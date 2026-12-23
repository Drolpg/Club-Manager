"""A decisão vale só para a versão que a pessoa leu (RF-036 a RF-038).

O solicitante pode retirar e reenviar enquanto a tela de quem decide está aberta: a decisão tomada sobre a
versão antiga é recusada, e nada muda.
"""

import threading
import uuid
from collections.abc import Callable
from typing import Any

import pytest
from django.db import connection, transaction

from aprovacoes.models import Decisao, MotivoDeDecisao, Solicitacao
from aprovacoes.services import decisoes, solicitacoes
from aprovacoes.tests.conftest import APROVAR_TESTE, SOLICITACOES, TipoDeTeste, com_cargo, enviada, pedido
from auditoria import public as auditoria
from kernel.errors import BusinessError
from tests import apoio
from tests.apoio import Usuario

DECISOES = ("aprovar", "contestar", "recusar")
_ESPERA = 30


def _motivo(acao: str) -> str:
    motivo = MotivoDeDecisao.objects.filter(tipo_de_decisao=f"solicitacao.{acao}", ativo=True).first()
    if motivo is None:  # Nos testes com transação real, a tabela começa vazia.
        motivo = MotivoDeDecisao.objects.create(
            tipo_de_decisao=f"solicitacao.{acao}", texto=f"Motivo de {acao}"
        )
    return str(motivo.id)


def _corpo(acao: str, **extra: Any) -> dict[str, Any]:
    mensagem = {"mensagem": "Ajuste o pedido."} if acao == "contestar" else {}
    return {"motivo_id": _motivo(acao), "texto": "", **mensagem, **extra}


def _decidir(usuario: Usuario, solicitacao: Any, acao: str, **corpo: Any) -> Any:
    return apoio.cliente_de(usuario).post(
        f"{SOLICITACOES}{solicitacao.id}/{acao}/", _corpo(acao, **corpo), format="json"
    )


def _erro(resposta: Any) -> tuple[int, str]:
    return resposta.status_code, resposta.json()["error"]["code"]


def _retirar_e_reenviar(solicitacao: Any, valor: str = "10000.00") -> None:
    ator = solicitacao.solicitante_id
    solicitacoes.retirar(ator_id=ator, solicitacao_id=solicitacao.id)
    solicitacoes.reenviar(ator_id=ator, solicitacao_id=solicitacao.id, conteudo=pedido(valor=valor))


@pytest.mark.django_db
@pytest.mark.parametrize("acao", DECISOES)
@pytest.mark.parametrize("versao", [None, 0, "abc"])
def test_sem_a_versao_ou_com_ela_invalida_o_erro_vem_no_campo(
    aprovador: Usuario, diretor_com_cargo: Usuario, acao: str, versao: Any
) -> None:
    solicitacao = enviada(diretor_com_cargo)
    extra = {} if versao is None else {"versao": versao}

    resposta = _decidir(aprovador, solicitacao, acao, **extra)

    assert _erro(resposta) == (400, "VALIDATION_ERROR")
    assert list(resposta.json()["error"]["details"]) == ["versao"]
    assert not Decisao.objects.exists()


@pytest.mark.django_db
@pytest.mark.parametrize("acao", DECISOES)
def test_a_versao_antiga_e_recusada_sem_nenhum_efeito(
    tipo_de_teste: TipoDeTeste, aprovador: Usuario, diretor_com_cargo: Usuario, acao: str
) -> None:
    solicitacao = enviada(diretor_com_cargo)
    _retirar_e_reenviar(solicitacao)
    registros = len(auditoria.historico_do_item("solicitacao", solicitacao.id))
    recebidas = list(tipo_de_teste.recebidas)
    client = apoio.cliente_de(diretor_com_cargo)
    avisos = client.get("/api/v1/notificacoes/").json()["itens"]

    resposta = _decidir(aprovador, solicitacao, acao, versao=1)

    assert _erro(resposta) == (409, "VERSAO_DESATUALIZADA")
    solicitacao.refresh_from_db()
    assert (solicitacao.situacao, solicitacao.numero_da_versao_atual) == ("EM_ANALISE", 2)
    assert not Decisao.objects.exists()
    assert len(auditoria.historico_do_item("solicitacao", solicitacao.id)) == registros
    assert tipo_de_teste.recebidas == recebidas
    assert client.get("/api/v1/notificacoes/").json()["itens"] == avisos


@pytest.mark.django_db
@pytest.mark.parametrize("acao", DECISOES)
def test_a_versao_atual_e_decidida(aprovador: Usuario, diretor_com_cargo: Usuario, acao: str) -> None:
    solicitacao = enviada(diretor_com_cargo)
    _retirar_e_reenviar(solicitacao)

    assert _decidir(aprovador, solicitacao, acao, versao=2).status_code == 200

    assert Decisao.objects.get().versao.numero == 2


@pytest.mark.django_db
def test_uma_versao_que_ainda_nao_existe_tambem_e_recusada(
    aprovador: Usuario, diretor_com_cargo: Usuario
) -> None:
    assert _erro(_decidir(aprovador, enviada(diretor_com_cargo), "aprovar", versao=2)) == (
        409,
        "VERSAO_DESATUALIZADA",
    )


@pytest.mark.django_db
@pytest.mark.parametrize("acao", DECISOES)
def test_quem_nao_pode_decidir_nao_descobre_que_a_versao_mudou(
    tipo_de_teste: TipoDeTeste, diretor_com_cargo: Usuario, acao: str
) -> None:
    solicitacao = enviada(diretor_com_cargo)
    _retirar_e_reenviar(solicitacao)

    resposta = _decidir(com_cargo("leitor"), solicitacao, acao, versao=1)

    assert _erro(resposta) == (403, "PERMISSION_DENIED")


@pytest.mark.django_db
def test_a_retirada_e_nao_reenviada_diz_que_nao_esta_em_analise(
    aprovador: Usuario, diretor_com_cargo: Usuario
) -> None:
    solicitacao = enviada(diretor_com_cargo)
    solicitacoes.retirar(ator_id=diretor_com_cargo.id, solicitacao_id=solicitacao.id)

    assert _erro(_decidir(aprovador, solicitacao, "aprovar", versao=1)) == (422, "NAO_ESTA_EM_ANALISE")


# --- com duas transações de verdade ---


def _em_outra_thread(comando: Callable[[], Any], resultados: list[str]) -> threading.Thread:
    def rodar() -> None:
        try:
            comando()
            resultados.append("sucesso")
        except BusinessError as erro:
            resultados.append(erro.code)
        finally:
            connection.close()

    thread = threading.Thread(target=rodar)
    thread.start()
    return thread


def _aprovar(ator_id: uuid.UUID, solicitacao_id: uuid.UUID, motivo_id: uuid.UUID) -> Callable[[], Any]:
    return lambda: decisoes.aprovar(
        ator_id=ator_id, solicitacao_id=solicitacao_id, motivo_id=motivo_id, versao=1
    )


@pytest.mark.django_db(transaction=True)
def test_a_decisao_que_espera_o_reenvio_e_recusada(tipo_de_teste: TipoDeTeste) -> None:
    solicitacao = enviada(com_cargo("caio"))
    aprovar = _aprovar(com_cargo("dora", APROVAR_TESTE).id, solicitacao.id, uuid.UUID(_motivo("aprovar")))
    resultados: list[str] = []

    # O reenvio ainda não foi confirmado quando a decisão chega: ela espera e só então confere a versão.
    with transaction.atomic():
        _retirar_e_reenviar(solicitacao)
        thread = _em_outra_thread(aprovar, resultados)
        apoio.esperar_quem_esta_na_minha_trava()
    thread.join(timeout=_ESPERA)

    assert resultados == ["VERSAO_DESATUALIZADA"]
    assert not Decisao.objects.exists()


@pytest.mark.django_db(transaction=True)
def test_reenviar_e_aprovar_ao_mesmo_tempo_nunca_decide_o_que_nao_foi_lido(
    tipo_de_teste: TipoDeTeste,
) -> None:
    solicitacao = enviada(com_cargo("caio"))
    aprovar = _aprovar(com_cargo("dora", APROVAR_TESTE).id, solicitacao.id, uuid.UUID(_motivo("aprovar")))
    barreira = threading.Barrier(2)
    da_decisao: list[str] = []
    do_reenvio: list[str] = []

    def juntos(comando: Callable[[], Any]) -> Callable[[], Any]:
        def rodar() -> None:
            barreira.wait(timeout=_ESPERA)
            comando()

        return rodar

    threads = [
        _em_outra_thread(juntos(aprovar), da_decisao),
        _em_outra_thread(juntos(lambda: _retirar_e_reenviar(solicitacao)), do_reenvio),
    ]
    for thread in threads:
        thread.join(timeout=_ESPERA)

    final = Solicitacao.objects.get(pk=solicitacao.id)
    if da_decisao == ["sucesso"]:
        assert (final.situacao, final.numero_da_versao_atual) == ("APROVADA", 1), do_reenvio
        assert Decisao.objects.get().versao.numero == 1
    else:
        assert da_decisao[0] in ("VERSAO_DESATUALIZADA", "NAO_ESTA_EM_ANALISE")
        assert (final.situacao, final.numero_da_versao_atual) == ("EM_ANALISE", 2)
        assert not Decisao.objects.exists()
