"""O envio do push pelo provedor: só o pendente, com a sessão conferida e a linha travada (RF-158, RF-161)."""

import threading
import uuid
from collections.abc import Iterator
from datetime import timedelta
from typing import Any

import pytest
from django.db import connection
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from notificacoes import public, tasks, tipos
from notificacoes.models import (
    AparelhoDePush,
    EnvioDePush,
    MotivoDaDesativacao,
    MotivoDoPush,
    Notificacao,
    SituacaoDoPush,
)
from notificacoes.provedor_de_push import FalhaPassageiraDoPush, TipoDeResultado
from notificacoes.services import aparelhos, push
from notificacoes.tests.provedor_de_push_falso import ProvedorDePushFalso
from tests.apoio import SENHA, Situacao, Usuario, criar_diretor

pytestmark = pytest.mark.django_db

FALSO = "notificacoes.tests.provedor_de_push_falso.ProvedorDePushFalso"
PEDE_ACAO = "teste.envio_pede_acao"
INFORMATIVO = "teste.envio_informativo"
TEXTO = public.TextoDoPush("Aviso de teste", "Um aviso de teste chegou.")


@pytest.fixture(autouse=True)
def _provedor_e_tipos() -> Iterator[None]:
    ProvedorDePushFalso.reiniciar()
    tipos.registrar_tipo(PEDE_ACAO, pede_acao=True, descricao="Pede ação.", push=TEXTO)
    tipos.registrar_tipo(INFORMATIVO, pede_acao=False, descricao="Informa.", push=TEXTO)
    try:
        with override_settings(PROVEDOR_DE_PUSH=FALSO):
            yield
    finally:
        tipos.remover_para_testes(PEDE_ACAO)
        tipos.remover_para_testes(INFORMATIVO)


def _sessao_do_app(usuario: Usuario) -> uuid.UUID:
    resposta = APIClient().post(
        "/api/v1/acesso/app/sessao/",
        {
            "identificador": usuario.nome_de_usuario,
            "senha": SENHA,
            "aparelho": {"instalacao_id": str(uuid.uuid4()), "plataforma": "ANDROID", "modelo": "Pixel 8"},
        },
    )
    assert resposta.status_code == 200, resposta.content
    return uuid.UUID(resposta.json()["sessao"]["id"])


def _aparelho(usuario: Usuario) -> AparelhoDePush:
    sessao_id = _sessao_do_app(usuario)
    aparelhos.registrar(
        usuario_id=usuario.id, sessao_id=sessao_id, token_de_push=f"fcm:{sessao_id}", plataforma="ANDROID"
    )
    return AparelhoDePush.objects.ativos().get(sessao_id=sessao_id)


def _notificar(tipo: str, usuario: Usuario, chave: str = "fato:1") -> Notificacao:
    public.notificar(
        tipo=tipo,
        destinatarios=[usuario.id],
        titulo="Título da caixa com Fulano e R$ 10,00",
        texto="Texto da caixa com valor e nome",
        item_tipo="cobranca",
        item_id=uuid.uuid7(),
        caminho="/cobrancas/1",
        chave=chave,
    )
    return Notificacao.objects.get(chave=chave, destinatario_id=usuario.id)


def _executar_como_o_worker(envio_id: uuid.UUID) -> Any:
    """Novas tentativas e `on_failure` valem só sem a propagação dos testes (como no teste do e-mail)."""
    conf = tasks.enviar_push.app.conf
    propaga = conf.task_eager_propagates
    conf.task_eager_propagates = False
    try:
        return tasks.enviar_push.apply(args=[str(envio_id)])
    finally:
        conf.task_eager_propagates = propaga


def test_ca11_cada_aparelho_recebe_um_pedido_depois_do_commit(
    diretor: Usuario, django_capture_on_commit_callbacks: Any
) -> None:
    _aparelho(diretor)
    _aparelho(diretor)

    with django_capture_on_commit_callbacks(execute=False) as pendentes:
        _notificar(PEDE_ACAO, diretor)
    assert ProvedorDePushFalso.pedidos == []
    for callback in pendentes:
        callback()

    assert len(ProvedorDePushFalso.pedidos) == 2
    assert set(EnvioDePush.objects.values_list("situacao", flat=True)) == {SituacaoDoPush.ENVIADO}
    assert all(e.enviado_em is not None and e.tentativas == 1 for e in EnvioDePush.objects.all())


def test_ca11_sem_commit_nao_ha_pedido_ao_provedor(
    diretor: Usuario, django_capture_on_commit_callbacks: Any
) -> None:
    _aparelho(diretor)

    with django_capture_on_commit_callbacks(execute=False) as pendentes:
        _notificar(PEDE_ACAO, diretor)

    assert len(pendentes) >= 1
    assert ProvedorDePushFalso.pedidos == []


def test_ca17_o_pedido_leva_o_texto_do_tipo_o_canal_e_so_o_id(diretor: Usuario) -> None:
    aparelho = _aparelho(diretor)
    notificacao = _notificar(PEDE_ACAO, diretor)

    push.enviar(EnvioDePush.objects.get().id)

    (pedido,) = ProvedorDePushFalso.pedidos
    assert (pedido.titulo, pedido.texto) == (TEXTO.titulo, TEXTO.texto)
    assert (pedido.canal, pedido.pede_acao) == ("pedem_acao", True)
    assert pedido.notificacao_id == notificacao.id
    assert pedido.token_de_push == aparelho.token_de_push


def test_o_informativo_sai_no_canal_dos_informativos(diretor: Usuario) -> None:
    _aparelho(diretor)
    _notificar(INFORMATIVO, diretor)

    push.enviar(EnvioDePush.objects.get().id)

    assert ProvedorDePushFalso.pedidos[0].canal == "informativos"


def test_ca12_a_tarefa_duas_vezes_chama_o_provedor_uma_vez(diretor: Usuario) -> None:
    _aparelho(diretor)
    _notificar(PEDE_ACAO, diretor)
    envio_id = EnvioDePush.objects.get().id

    tasks.enviar_push.delay(str(envio_id))
    tasks.enviar_push.delay(str(envio_id))

    assert len(ProvedorDePushFalso.pedidos) == 1


def test_ca14_destinatario_que_ficou_inativo_dispensa_sem_chamar_o_provedor(diretor: Usuario) -> None:
    _aparelho(diretor)
    _notificar(PEDE_ACAO, diretor)
    # Só o usuário muda: desativar pelo serviço encerraria a sessão e o aparelho junto.
    Usuario.objects.filter(pk=diretor.pk).update(situacao=Situacao.INATIVO)

    push.enviar(EnvioDePush.objects.get().id)

    assert ProvedorDePushFalso.pedidos == []
    assert EnvioDePush.objects.get().motivo == MotivoDoPush.DESTINATARIO_INATIVO


def test_ca14_aparelho_desativado_no_meio_tempo_dispensa(diretor: Usuario) -> None:
    aparelho = _aparelho(diretor)
    _notificar(PEDE_ACAO, diretor)
    AparelhoDePush.objects.filter(pk=aparelho.pk).desativar(
        agora=timezone.now(), motivo=MotivoDaDesativacao.TOKEN_SUBSTITUIDO
    )

    push.enviar(EnvioDePush.objects.get().id)

    assert ProvedorDePushFalso.pedidos == []
    assert EnvioDePush.objects.get().motivo == MotivoDoPush.APARELHO_INATIVO


def test_ca08_sessao_vencida_desativa_o_aparelho_e_dispensa(diretor: Usuario) -> None:
    aparelho = _aparelho(diretor)
    _notificar(PEDE_ACAO, diretor)

    push.enviar(EnvioDePush.objects.get().id, agora=timezone.now() + timedelta(days=31))

    assert ProvedorDePushFalso.pedidos == []
    assert EnvioDePush.objects.get().motivo == MotivoDoPush.SESSAO_SEM_VALIDADE
    aparelho.refresh_from_db()
    assert (aparelho.motivo_da_desativacao, aparelho.token_de_push) == (
        MotivoDaDesativacao.SESSAO_SEM_VALIDADE,
        "",
    )


@pytest.mark.parametrize("origem", ["token inválido", "token apagado no celular ao sair sem rede"])
def test_token_recusado_falha_o_envio_e_desativa_o_aparelho(diretor: Usuario, origem: str) -> None:
    # O provedor recusa do mesmo jeito o token inválido e o que o app apagou ao sair sem rede.
    aparelho = _aparelho(diretor)
    _notificar(PEDE_ACAO, diretor)
    ProvedorDePushFalso.reiniciar(TipoDeResultado.TOKEN_RECUSADO)

    push.enviar(EnvioDePush.objects.get().id)

    envio = EnvioDePush.objects.get()
    assert (envio.situacao, envio.motivo) == (SituacaoDoPush.FALHOU, MotivoDoPush.TOKEN_RECUSADO)
    aparelho.refresh_from_db()
    assert (aparelho.motivo_da_desativacao, aparelho.token_de_push) == (
        MotivoDaDesativacao.TOKEN_RECUSADO,
        "",
    )


def test_ca15_falha_passageira_e_tentada_de_novo_e_acaba_enviada(diretor: Usuario) -> None:
    _aparelho(diretor)
    _notificar(PEDE_ACAO, diretor)
    ProvedorDePushFalso.reiniciar(FalhaPassageiraDoPush("503"), FalhaPassageiraDoPush("429"))
    envio_id = EnvioDePush.objects.get().id

    resultado = _executar_como_o_worker(envio_id)

    envio = EnvioDePush.objects.get()
    assert resultado.successful()
    assert (envio.situacao, envio.tentativas) == (SituacaoDoPush.ENVIADO, 3)


def test_ca15_esgotadas_as_cinco_tentativas_o_envio_falha_e_a_notificacao_fica(diretor: Usuario) -> None:
    _aparelho(diretor)
    notificacao = _notificar(PEDE_ACAO, diretor)
    ProvedorDePushFalso.reiniciar(*[FalhaPassageiraDoPush("503")] * 10)

    resultado = _executar_como_o_worker(EnvioDePush.objects.get().id)

    envio = EnvioDePush.objects.get()
    assert resultado.failed()
    assert len(ProvedorDePushFalso.pedidos) == 5
    assert (envio.situacao, envio.motivo, envio.tentativas) == (
        SituacaoDoPush.FALHOU,
        MotivoDoPush.TENTATIVAS_ESGOTADAS,
        5,
    )
    assert Notificacao.objects.filter(pk=notificacao.pk).exists()


def test_a_nova_tentativa_vale_so_para_a_falha_passageira() -> None:
    assert set(tasks.enviar_push.autoretry_for) == {FalhaPassageiraDoPush}
    assert tasks.enviar_push.max_retries == 4
    assert tasks.enviar_push.retry_backoff == 60


def test_ca22_o_pedido_nao_leva_nada_da_caixa(diretor: Usuario) -> None:
    _aparelho(diretor)
    _notificar(PEDE_ACAO, diretor)

    push.enviar(EnvioDePush.objects.get().id)

    pedido = ProvedorDePushFalso.pedidos[0]
    texto_do_pedido = repr(pedido)
    for proibido in ("Fulano", "R$", "10,00", "Título da caixa", "Texto da caixa", "/cobrancas", "cobranca"):
        assert proibido not in texto_do_pedido


@pytest.mark.django_db(transaction=True)
def test_ca31_duas_execucoes_ao_mesmo_tempo_chamam_o_provedor_uma_vez() -> None:
    # Sem a transação dos outros testes, o que roda depois do commit rodaria na hora: o envio é criado à mão.
    diretor = criar_diretor("bia")
    aparelho = _aparelho(diretor)
    notificacao = Notificacao.objects.create(
        destinatario_id=diretor.id,
        tipo=PEDE_ACAO,
        pede_acao=True,
        titulo="Título",
        texto="Texto",
        item_tipo="usuario",
        item_id=diretor.id,
        caminho="/",
        chave="fato:concorrente",
        email_situacao="DISPENSADO",
    )
    envio_id = EnvioDePush.objects.create(
        notificacao=notificacao, aparelho=aparelho, situacao=SituacaoDoPush.PENDENTE, criado_em=timezone.now()
    ).id
    barreira = threading.Barrier(2)
    erros: list[BaseException] = []

    def executar() -> None:
        try:
            barreira.wait()
            push.enviar(envio_id)
        except BaseException as erro:
            erros.append(erro)
        finally:
            connection.close()

    linhas = [threading.Thread(target=executar) for _ in range(2)]
    for linha in linhas:
        linha.start()
    for linha in linhas:
        linha.join()

    assert erros == []
    assert len(ProvedorDePushFalso.pedidos) == 1
    assert EnvioDePush.objects.get().situacao == SituacaoDoPush.ENVIADO
