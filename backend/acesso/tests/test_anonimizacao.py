"""Anonimizar a conta desativada, a pedido da pessoa: não tem volta (RF-180, RN-039)."""

import uuid
from collections.abc import Callable
from datetime import UTC, date, datetime, timedelta
from typing import Any
from unittest import mock

import pytest
from django.contrib.auth import SESSION_KEY
from django.contrib.sessions.backends.db import SessionStore
from django.contrib.sessions.models import Session
from django.core import mail
from django.utils import timezone
from rest_framework.test import APIClient

from acesso import public
from acesso.domain.anonimizacao import marcadores
from acesso.domain.autorizacao import acoes_do_usuario
from acesso.google import IdentidadeGoogle
from acesso.models import (
    ModoDeEntrada,
    MotivoDoEncerramento,
    SessaoDoAplicativo,
    Situacao,
    SituacaoDaTroca,
    TrocaDeEmail,
    Usuario,
)
from acesso.services import anonimizacao, google, senha, sessao_do_aplicativo, usuarios
from acesso.tests.conftest import SENHA, criar_diretor
from auditoria import public as auditoria
from kernel import events
from kernel.errors import BusinessError
from tests.concorrencia import cruzar

USUARIOS = "/api/v1/acesso/usuarios/"
PEDIDO_EM = date(2026, 3, 9)
AGORA = datetime(2026, 3, 10, 12, 0, tzinfo=UTC)


def _aparelho(usuario: Usuario) -> SessaoDoAplicativo:
    sessao, _ = sessao_do_aplicativo.abrir(
        usuario=usuario,
        instalacao_id=uuid.uuid4(),
        plataforma="ANDROID",
        modelo="Pixel 8 da Bia",
        modo=ModoDeEntrada.SENHA,
    )
    return sessao


@pytest.fixture
def bia(db: None) -> Usuario:
    """Uma conta desativada com tudo o que o cadastro pode guardar de alguém."""
    usuario = criar_diretor("bia")
    for _ in range(2):
        _aparelho(usuario)
    Usuario.objects.filter(pk=usuario.pk).update(
        google_sub="google-da-bia", last_login=AGORA, email_verificado_em=AGORA, admin=True
    )
    TrocaDeEmail.objects.create(
        usuario=usuario,
        pedida_por=usuario,
        pedida_em=AGORA,
        expira_em=AGORA,
        encerrada_em=AGORA,
        situacao=SituacaoDaTroca.CONFIRMADA,
        email_anterior="antiga@exemplo.com",
    )
    sessao_do_aplicativo.encerrar_todas(
        usuario_id=usuario.id, motivo=MotivoDoEncerramento.USUARIO_DESATIVADO, ator_id=None
    )
    Usuario.objects.filter(pk=usuario.pk).update(situacao=Situacao.INATIVO)
    usuario.refresh_from_db()
    return usuario


@pytest.fixture
def publicados(tratadores_de_eventos: None) -> list[Any]:
    lista: list[Any] = []
    for evento in (public.AnonimizacaoPedida, public.NomeDoUsuarioTrocado, public.UsuarioAnonimizado):
        events.subscribe(evento, lista.append)
    return lista


def _anonimizar(client: APIClient, usuario: Usuario, **mudancas: Any) -> Any:
    corpo: dict[str, Any] = {
        "pedido_em": PEDIDO_EM.isoformat(),
        "nome_de_usuario": usuario.nome_de_usuario,
        "senha": SENHA,
    }
    corpo.update(mudancas)
    return client.post(f"{USUARIOS}{usuario.id}/anonimizar/", corpo, format="json")


def _erro(resposta: Any) -> tuple[int, str]:
    return resposta.status_code, resposta.json()["error"]["code"]


def _linha(usuario: Usuario) -> dict[str, Any]:
    return dict(Usuario.objects.filter(pk=usuario.pk).values().get())


def _acoes(usuario: Usuario) -> list[str]:
    return [r.acao for r in auditoria.historico_do_item("usuario", usuario.id)]


@pytest.mark.django_db
def test_os_dados_da_pessoa_saem_da_conta(client_admin: APIClient, bia: Usuario) -> None:
    antes = _linha(bia)

    with mock.patch.object(timezone, "now", return_value=timezone.now()) as agora:
        resposta = _anonimizar(client_admin, bia)

    assert resposta.status_code == 200, resposta.content
    depois = _linha(bia)
    marcador = marcadores(bia.id)
    senha_guardada = depois.pop("password")
    assert senha_guardada.startswith("!")
    antes.pop("password")
    assert depois == {
        **antes,
        "nome": marcador.nome,
        "nome_de_usuario": marcador.nome_de_usuario,
        "email": marcador.email,
        "telefone": "",
        "google_sub": None,
        "last_login": None,
        "admin": False,
        "anonimizado_em": agora.return_value,
    }


@pytest.mark.django_db
def test_a_resposta_diz_que_a_conta_foi_anonimizada_e_nao_oferece_mais_nada(
    client_admin: APIClient, bia: Usuario
) -> None:
    antes = next(u for u in client_admin.get(USUARIOS).json() if u["id"] == str(bia.id))
    assert (antes["anonimizado"], "anonimizar" in antes["acoes"]) == (False, True)

    corpo = _anonimizar(client_admin, bia).json()

    assert (corpo["anonimizado"], corpo["acoes"], corpo["situacao"]) == (True, [], "INATIVO")
    assert corpo["nome"] == marcadores(bia.id).nome
    lista = next(u for u in client_admin.get(USUARIOS).json() if u["id"] == str(bia.id))
    assert lista == corpo


@pytest.mark.django_db
def test_o_aparelho_e_os_enderecos_da_troca_de_email_tambem_saem(
    client_admin: APIClient, bia: Usuario
) -> None:
    instalacoes = set(SessaoDoAplicativo.objects.values_list("instalacao_id", flat=True))
    TrocaDeEmail.objects.create(
        usuario=bia, pedida_por=bia, pedida_em=AGORA, expira_em=AGORA, email_novo="nova@exemplo.com"
    )

    _anonimizar(client_admin, bia)

    sessoes = list(SessaoDoAplicativo.objects.filter(usuario=bia))
    assert [s.modelo for s in sessoes] == ["Aparelho removido", "Aparelho removido"]
    novas = {s.instalacao_id for s in sessoes}
    assert len(novas) == 2
    assert not novas & instalacoes
    trocas = TrocaDeEmail.objects.filter(usuario=bia)
    assert set(trocas.values_list("email_novo", "email_anterior")) == {("", "")}
    assert set(trocas.values_list("situacao", flat=True)) == {"CONFIRMADA", "CANCELADA"}


@pytest.mark.django_db
def test_a_sessao_que_tenha_sobrado_e_encerrada(client_admin: APIClient, bia: Usuario) -> None:
    """Desativar já encerra todas; o que tiver escapado não pode voltar a valer."""
    SessaoDoAplicativo.objects.filter(usuario=bia).update(encerrada_em=None, motivo_do_encerramento="")
    do_site = SessionStore()
    do_site[SESSION_KEY] = str(bia.id)
    do_site.create()

    _anonimizar(client_admin, bia)

    assert not SessaoDoAplicativo.objects.filter(usuario=bia, encerrada_em=None).exists()
    assert not Session.objects.filter(session_key=do_site.session_key).exists()


@pytest.mark.django_db
def test_as_outras_contas_nao_mudam(client_admin: APIClient, admin: Usuario, bia: Usuario) -> None:
    outra = criar_diretor("caio")
    _aparelho(outra)
    antes = (_linha(outra), list(SessaoDoAplicativo.objects.filter(usuario=outra).values()))

    _anonimizar(client_admin, bia)

    assert (_linha(outra), list(SessaoDoAplicativo.objects.filter(usuario=outra).values())) == antes
    admin.refresh_from_db()
    assert (admin.nome, admin.admin, admin.situacao) == ("Ana Admin", True, Situacao.ATIVO)


@pytest.mark.django_db
def test_a_auditoria_diz_quem_e_quando_foi_pedido_e_nada_da_pessoa(
    client_admin: APIClient, admin: Usuario, bia: Usuario
) -> None:
    ja_havia = len(auditoria.historico_do_item("usuario", bia.id))

    _anonimizar(client_admin, bia)

    registros = [r for r in auditoria.historico_do_item("usuario", bia.id) if r.acao == "CONTA_ANONIMIZADA"]
    assert len(auditoria.historico_do_item("usuario", bia.id)) == ja_havia + 1
    (registro,) = registros
    assert (registro.ator_id, registro.dados) == (admin.id, {"pedido_em": "2026-03-09"})
    assert registro.justificativa == ""


@pytest.mark.django_db
def test_os_modulos_sao_avisados_antes_e_depois(
    client_admin: APIClient, bia: Usuario, publicados: list[Any]
) -> None:
    _anonimizar(client_admin, bia)

    assert publicados == [
        public.AnonimizacaoPedida(usuario_id=bia.id),
        public.NomeDoUsuarioTrocado(usuario_id=bia.id, nome_anterior="Diretor bia"),
        public.UsuarioAnonimizado(usuario_id=bia.id),
    ]


# O que é recusado.


@pytest.mark.django_db
def test_a_senha_errada_volta_no_campo_e_a_sexta_nem_e_conferida(
    client_admin: APIClient, bia: Usuario
) -> None:
    antes = _linha(bia)

    for _ in range(5):
        resposta = _anonimizar(client_admin, bia, senha="errada")
        assert _erro(resposta) == (400, "VALIDATION_ERROR")
        assert set(resposta.json()["error"]["details"]) == {"senha"}

    assert _erro(_anonimizar(client_admin, bia)) == (429, "MUITAS_TENTATIVAS")
    assert _linha(bia) == antes


@pytest.mark.django_db
def test_a_senha_da_pessoa_nao_serve_no_lugar_da_de_quem_pede(client_admin: APIClient, bia: Usuario) -> None:
    bia.set_password("a-senha-so-da-bia")
    bia.save(update_fields=["password"])

    assert _erro(_anonimizar(client_admin, bia, senha="a-senha-so-da-bia")) == (400, "VALIDATION_ERROR")


@pytest.mark.django_db
@pytest.mark.parametrize("digitado", ["bia2", "BIA", "bi", "Diretor bia", "ana.admin"])
def test_o_nome_de_usuario_digitado_tem_de_ser_o_da_conta(
    client_admin: APIClient, bia: Usuario, digitado: str
) -> None:
    antes = _linha(bia)

    resposta = _anonimizar(client_admin, bia, nome_de_usuario=digitado)

    assert _erro(resposta) == (400, "VALIDATION_ERROR")
    assert set(resposta.json()["error"]["details"]) == {"nome_de_usuario"}
    assert "bia" not in str(resposta.json()["error"])
    assert _linha(bia) == antes


@pytest.mark.django_db
def test_a_data_do_pedido_vai_ate_hoje(client_admin: APIClient, bia: Usuario) -> None:
    hoje = timezone.localdate()

    resposta = _anonimizar(client_admin, bia, pedido_em=(hoje + timedelta(days=1)).isoformat())
    assert _erro(resposta) == (400, "VALIDATION_ERROR")
    assert set(resposta.json()["error"]["details"]) == {"pedido_em"}

    assert _anonimizar(client_admin, bia, pedido_em=hoje.isoformat()).status_code == 200


@pytest.mark.django_db
@pytest.mark.parametrize("campo", ["pedido_em", "nome_de_usuario", "senha"])
@pytest.mark.parametrize("valor", ["", None])
def test_os_tres_campos_sao_obrigatorios(
    client_admin: APIClient, bia: Usuario, campo: str, valor: str | None
) -> None:
    resposta = _anonimizar(client_admin, bia, **{campo: valor})

    assert resposta.status_code == 400
    assert set(resposta.json()["error"]["details"]) == {campo}


@pytest.mark.django_db
def test_nao_ha_campo_de_texto_livre(client_admin: APIClient, bia: Usuario) -> None:
    resposta = _anonimizar(client_admin, bia, motivo="A pessoa pediu por carta")

    assert resposta.status_code == 400
    assert set(resposta.json()["error"]["details"]) == {"motivo"}
    bia.refresh_from_db()
    assert bia.anonimizado_em is None


@pytest.mark.django_db
def test_ninguem_anonimiza_a_propria_conta(client_admin: APIClient, admin: Usuario) -> None:
    assert _erro(_anonimizar(client_admin, admin)) == (422, "NAO_PODE_ALTERAR_A_SI_MESMO")


@pytest.mark.django_db
@pytest.mark.parametrize("situacao", [Situacao.ATIVO, Situacao.AGUARDANDO_VERIFICACAO])
def test_so_a_conta_desativada_e_anonimizada(client_admin: APIClient, situacao: Situacao) -> None:
    caio = criar_diretor("caio", situacao)
    antes = _linha(caio)

    assert _erro(_anonimizar(client_admin, caio)) == (422, "USUARIO_NAO_ESTA_INATIVO")
    assert _linha(caio) == antes


@pytest.mark.django_db
def test_repetir_e_recusado_e_nao_muda_nada(
    client_admin: APIClient, bia: Usuario, publicados: list[Any]
) -> None:
    _anonimizar(client_admin, bia)
    antes, acoes = _linha(bia), _acoes(bia)
    publicados.clear()
    bia.refresh_from_db()

    assert _erro(_anonimizar(client_admin, bia)) == (409, "CONTA_ANONIMIZADA")
    assert _erro(_anonimizar(client_admin, bia, nome_de_usuario="bia")) == (409, "CONTA_ANONIMIZADA")

    assert (_linha(bia), _acoes(bia), publicados) == (antes, acoes, [])


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("rota", "corpo"),
    [
        ("desativar", {}),
        ("reativar", {}),
        ("tornar-admin", {}),
        ("remover-admin", {}),
        ("nome", {"nome": "Beatriz"}),
        ("trocar-email", {"email": "nova@exemplo.com"}),
    ],
)
def test_a_conta_anonimizada_nao_aceita_mais_nenhuma_acao(
    client_admin: APIClient, bia: Usuario, rota: str, corpo: dict[str, str]
) -> None:
    _anonimizar(client_admin, bia)
    antes = _linha(bia)

    resposta = client_admin.post(f"{USUARIOS}{bia.id}/{rota}/", corpo, format="json")

    assert _erro(resposta) == (409, "CONTA_ANONIMIZADA")
    assert _linha(bia) == antes


@pytest.mark.django_db
def test_so_o_admin_anonimiza(client_diretor: APIClient, diretor: Usuario) -> None:
    dani = criar_diretor("dani", Situacao.INATIVO)

    assert _anonimizar(client_diretor, dani).status_code == 403
    # A rota recusa antes de olhar o corpo; o serviço, sozinho, recusa de novo.
    assert client_diretor.post(f"{USUARIOS}{dani.id}/anonimizar/", {}, format="json").status_code == 403
    assert _anonimizar(APIClient(), dani).status_code == 401
    with pytest.raises(BusinessError, match="Só o admin"):
        anonimizacao.anonimizar(
            ator=diretor,
            usuario_id=dani.id,
            pedido_em=PEDIDO_EM,
            nome_de_usuario="dani",
            senha="errada: nem chega a ser conferida",
            origem="203.0.113.7",
        )
    dani.refresh_from_db()
    assert dani.anonimizado_em is None


@pytest.mark.django_db
def test_conta_que_nao_existe_responde_404(client_admin: APIClient) -> None:
    corpo = {"pedido_em": "2026-03-09", "nome_de_usuario": "bia", "senha": SENHA}

    resposta = client_admin.post(f"{USUARIOS}019a0000-0000-7000-8000-000000000000/anonimizar/", corpo)

    assert _erro(resposta) == (404, "NOT_FOUND")


@pytest.mark.django_db
@pytest.mark.parametrize("anonimizado", [True, False])
@pytest.mark.parametrize("situacao", list(Situacao))
@pytest.mark.parametrize("e_o_proprio", [True, False])
def test_quando_a_acao_e_oferecida(situacao: Situacao, e_o_proprio: bool, anonimizado: bool) -> None:
    acoes = acoes_do_usuario(
        situacao=situacao.value,
        alvo_admin=False,
        e_o_proprio=e_o_proprio,
        ator_ativo=True,
        ator_admin=True,
        anonimizado=anonimizado,
    )

    if anonimizado:
        assert acoes == ()
    else:
        assert ("anonimizar" in acoes) is (situacao == Situacao.INATIVO and not e_o_proprio)


# Ninguém mais entra.


@pytest.mark.django_db
def test_nem_a_senha_nem_o_email_nem_o_google_abrem_a_conta(client_admin: APIClient, bia: Usuario) -> None:
    _anonimizar(client_admin, bia)
    mail.outbox.clear()

    for identificador in (
        "bia",
        "bia@exemplo.com",
        marcadores(bia.id).email,
        marcadores(bia.id).nome_de_usuario,
    ):
        resposta = APIClient().post(
            "/api/v1/acesso/sessao/", {"identificador": identificador, "senha": SENHA}
        )
        assert _erro(resposta) == (401, "CREDENCIAIS_INVALIDAS"), identificador
        senha.pedir_recuperacao(email=identificador)
    with pytest.raises(BusinessError):
        google.entrar(IdentidadeGoogle(sub="google-da-bia", email="bia@exemplo.com", nome="Bia"))
    assert mail.outbox == []


@pytest.mark.django_db
def test_a_pessoa_pode_se_cadastrar_de_novo_com_o_mesmo_email(client_admin: APIClient, bia: Usuario) -> None:
    _anonimizar(client_admin, bia)

    nova = criar_diretor("bia")

    assert nova.id != bia.id
    assert nova.email == "bia@exemplo.com"


# Tudo ou nada, com transações reais.


def _admin(nome_de_usuario: str) -> Usuario:
    usuario = criar_diretor(nome_de_usuario)
    usuario.tornar_admin()
    usuario.save(update_fields=["admin"])
    return usuario


def _pedido(ator: Usuario, alvo: Usuario, nome_de_usuario: str | None = None) -> Callable[[], Any]:
    return lambda: anonimizacao.anonimizar(
        ator=ator,
        usuario_id=alvo.id,
        pedido_em=PEDIDO_EM,
        nome_de_usuario=nome_de_usuario or alvo.nome_de_usuario,
        senha=SENHA,
        origem="203.0.113.7",
    )


@pytest.mark.django_db(transaction=True)
@pytest.mark.parametrize(
    "evento", [public.AnonimizacaoPedida, public.NomeDoUsuarioTrocado, public.UsuarioAnonimizado]
)
def test_se_um_modulo_recusa_ou_falha_nada_muda(tratadores_de_eventos: None, evento: type) -> None:
    ana, dani = _admin("adm.ana"), criar_diretor("dani")
    _aparelho(dani)
    usuarios.desativar(ator=ana, usuario_id=dani.id)
    antes = (_linha(dani), _acoes(dani), list(SessaoDoAplicativo.objects.values()))

    def recusar(_: Any) -> None:
        raise BusinessError("RECUSADO", "Não pode.", status=409)

    events.subscribe(evento, recusar)
    with pytest.raises(BusinessError, match="Não pode"):
        _pedido(ana, dani)()

    assert (_linha(dani), _acoes(dani), list(SessaoDoAplicativo.objects.values())) == antes


@pytest.mark.django_db(transaction=True)
def test_dois_admins_ao_mesmo_tempo_so_um_anonimiza() -> None:
    a, b, dani = _admin("adm.a"), _admin("adm.b"), criar_diretor("dani", Situacao.INATIVO)

    assert cruzar(_pedido(a, dani), _pedido(b, dani)) == "CONTA_ANONIMIZADA"

    (registro,) = auditoria.historico_do_item("usuario", dani.id)
    assert (registro.acao, registro.ator_id) == ("CONTA_ANONIMIZADA", a.id)


@pytest.mark.django_db(transaction=True)
def test_a_reativacao_que_chega_antes_impede() -> None:
    a, b, dani = _admin("adm.a"), _admin("adm.b"), criar_diretor("dani", Situacao.INATIVO)

    segunda = cruzar(lambda: usuarios.reativar(ator=a, usuario_id=dani.id), _pedido(b, dani))

    assert segunda == "USUARIO_NAO_ESTA_INATIVO"
    dani.refresh_from_db()
    assert (dani.nome, dani.situacao, dani.anonimizado_em) == ("Diretor dani", Situacao.ATIVO, None)


@pytest.mark.django_db(transaction=True)
def test_a_reativacao_que_chega_depois_e_recusada() -> None:
    a, b, dani = _admin("adm.a"), _admin("adm.b"), criar_diretor("dani", Situacao.INATIVO)

    segunda = cruzar(_pedido(a, dani), lambda: usuarios.reativar(ator=b, usuario_id=dani.id))

    assert segunda == "CONTA_ANONIMIZADA"
    dani.refresh_from_db()
    assert (dani.nome, dani.situacao) == (marcadores(dani.id).nome, Situacao.INATIVO)


@pytest.mark.django_db(transaction=True)
@pytest.mark.parametrize("tirar", [usuarios.remover_admin, usuarios.desativar])
def test_quem_acabou_de_deixar_de_ser_admin_nao_anonimiza(tirar: Callable[..., Usuario]) -> None:
    a, b, dani = _admin("adm.a"), _admin("adm.b"), criar_diretor("dani", Situacao.INATIVO)

    segunda = cruzar(lambda: tirar(ator=a, usuario_id=b.id), _pedido(b, dani))

    assert segunda == "PERMISSION_DENIED"
    dani.refresh_from_db()
    assert dani.anonimizado_em is None


@pytest.mark.django_db(transaction=True)
def test_a_senha_trocada_no_meio_do_caminho_nao_serve_mais() -> None:
    """A senha foi conferida fora da transação: quem a trocou por suspeita de roubo tem de conseguir parar."""
    ana, dani = _admin("adm.ana"), criar_diretor("dani", Situacao.INATIVO)
    token = senha.gerar_token_de_recuperacao(ana)

    segunda = cruzar(
        lambda: senha.redefinir(token=token, senha="outra-senha-bem-longa-e-nova"), _pedido(ana, dani)
    )

    assert segunda == "VALIDATION_ERROR"
    dani.refresh_from_db()
    assert dani.anonimizado_em is None


@pytest.mark.django_db(transaction=True)
def test_sempre_sobra_um_admin_ativo() -> None:
    """Dois admins: um desativa o outro e o anonimiza, enquanto o outro tenta desativar o primeiro."""
    a, b = _admin("adm.a"), _admin("adm.b")

    def desativar_e_anonimizar() -> None:
        usuarios.desativar(ator=a, usuario_id=b.id)
        _pedido(a, b)()

    segunda = cruzar(desativar_e_anonimizar, lambda: usuarios.desativar(ator=b, usuario_id=a.id))

    assert segunda == "PERMISSION_DENIED"
    assert list(Usuario.objects.filter(admin=True, situacao=Situacao.ATIVO)) == [a]
