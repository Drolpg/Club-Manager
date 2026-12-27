"""O administrador corrige o nome de uma conta (RF-181), sem o nome em auditoria, log ou fila (RNF-26)."""

import logging
from collections.abc import Iterator
from datetime import UTC, datetime
from typing import Any
from unittest import mock

import pytest
from django.core import mail
from rest_framework.test import APIClient

from acesso import public, tasks
from acesso.models import Situacao, Usuario
from acesso.services import correcao, usuarios
from acesso.tests.conftest import criar_diretor
from auditoria import public as auditoria
from kernel import events
from kernel.errors import BusinessError
from tests.concorrencia import cruzar

USUARIOS = "/api/v1/acesso/usuarios/"
ANTERIOR = "Diretor bia"
NOVO = "Beatriz Nóbrega"


@pytest.fixture(autouse=True)
def _executar_na_hora_o_que_roda_depois_do_commit(request: pytest.FixtureRequest) -> Iterator[None]:
    if request.node.get_closest_marker("django_db").kwargs.get("transaction"):
        yield
        return
    with mock.patch("django.db.transaction.on_commit", side_effect=lambda funcao, **_: funcao()):
        yield


@pytest.fixture
def publicados(tratadores_de_eventos: None) -> list[Any]:
    lista: list[Any] = []
    events.subscribe(public.NomeDoUsuarioTrocado, lista.append)
    return lista


def _corrigir(client: APIClient, usuario: Usuario, nome: Any = NOVO, **extra: Any) -> Any:
    return client.post(f"{USUARIOS}{usuario.id}/nome/", {"nome": nome, **extra})


def _acoes(usuario: Usuario) -> list[str]:
    return [r.acao for r in auditoria.historico_do_item("usuario", usuario.id)]


@pytest.mark.django_db
def test_o_nome_muda_a_pessoa_e_avisada_e_a_auditoria_registra(
    client_admin: APIClient, admin: Usuario, diretor: Usuario, publicados: list[Any]
) -> None:
    mail.outbox.clear()

    resposta = _corrigir(client_admin, diretor, f"  {NOVO} ")

    assert resposta.status_code == 200
    assert resposta.json()["nome"] == NOVO
    diretor.refresh_from_db()
    assert (diretor.nome, diretor.nome_de_usuario) == (NOVO, "bia")
    assert [m.to for m in mail.outbox] == [[diretor.email]]
    (registro,) = auditoria.historico_do_item("usuario", diretor.id)
    assert (registro.acao, registro.ator_id) == ("NOME_CORRIGIDO", admin.id)
    assert (registro.dados, registro.justificativa) == ({}, "")
    assert publicados == [public.NomeDoUsuarioTrocado(usuario_id=diretor.id, nome_anterior=ANTERIOR)]


@pytest.mark.django_db
def test_os_registros_antigos_passam_a_mostrar_o_nome_novo(client_admin: APIClient, diretor: Usuario) -> None:
    auditoria.registrar(ator_id=diretor.id, acao="TELEFONE_ALTERADO", item_tipo="usuario", item_id=diretor.id)

    _corrigir(client_admin, diretor)

    historico = client_admin.get(f"{USUARIOS}{diretor.id}/historico/").json()
    antigo = next(r for r in historico if r["acao"] == "TELEFONE_ALTERADO")
    assert antigo["ator"]["nome"] == NOVO


@pytest.mark.django_db
def test_nenhum_dos_nomes_vai_para_o_email_o_log_nem_a_fila(
    client_admin: APIClient, diretor: Usuario, caplog: pytest.LogCaptureFixture
) -> None:
    mail.outbox.clear()
    with (
        caplog.at_level(logging.DEBUG),
        mock.patch.object(
            tasks.enviar_email_de_nome_corrigido, "delay", wraps=tasks.enviar_email_de_nome_corrigido.delay
        ) as delay,
    ):
        assert _corrigir(client_admin, diretor).status_code == 200

    delay.assert_called_once_with(str(diretor.id))
    # Quem corrige escolhe o nome: no corpo da mensagem, ele viraria um texto qualquer enviado pelo clube.
    texto = f"{caplog.text} {mail.outbox[0].subject} {mail.outbox[0].body}"
    assert NOVO not in texto
    assert ANTERIOR not in texto


@pytest.mark.django_db
def test_o_proprio_admin_corrige_o_nome_dele(client_admin: APIClient, admin: Usuario) -> None:
    assert _corrigir(client_admin, admin).json()["nome"] == NOVO


@pytest.mark.django_db
def test_a_conta_desativada_e_corrigida_sem_email(client_admin: APIClient) -> None:
    dani = criar_diretor("dani", Situacao.INATIVO)
    mail.outbox.clear()

    assert _corrigir(client_admin, dani).status_code == 200

    assert mail.outbox == []
    assert _acoes(dani) == ["NOME_CORRIGIDO"]


@pytest.mark.django_db
def test_o_mesmo_nome_nao_faz_nada(client_admin: APIClient, diretor: Usuario, publicados: list[Any]) -> None:
    mail.outbox.clear()

    assert _corrigir(client_admin, diretor, ANTERIOR).status_code == 200

    assert (_acoes(diretor), mail.outbox, publicados) == ([], [], [])


@pytest.mark.django_db
def test_quem_ainda_nao_verificou_o_email_nao_e_corrigido(client_admin: APIClient) -> None:
    caio = criar_diretor("caio", Situacao.AGUARDANDO_VERIFICACAO)

    resposta = _corrigir(client_admin, caio)

    assert resposta.status_code == 422
    assert resposta.json()["error"]["code"] == "USUARIO_NAO_ESTA_ATIVO"
    caio.refresh_from_db()
    assert caio.nome == "Diretor caio"


@pytest.mark.django_db
def test_a_conta_anonimizada_nao_e_corrigida(client_admin: APIClient, diretor: Usuario) -> None:
    Usuario.objects.filter(pk=diretor.pk).update(
        situacao=Situacao.INATIVO, telefone="", anonimizado_em=datetime(2026, 3, 10, tzinfo=UTC)
    )

    resposta = _corrigir(client_admin, diretor)

    assert (resposta.status_code, resposta.json()["error"]["code"]) == (409, "CONTA_ANONIMIZADA")


@pytest.mark.django_db
@pytest.mark.parametrize("nome", ["", "   ", "x" * 121, None])
def test_nome_vazio_ou_longo_demais_e_recusado(client_admin: APIClient, diretor: Usuario, nome: Any) -> None:
    resposta = client_admin.post(f"{USUARIOS}{diretor.id}/nome/", {"nome": nome}, format="json")

    assert resposta.status_code == 400
    assert "nome" in resposta.json()["error"]["details"]


@pytest.mark.django_db
def test_a_rota_nao_aceita_outro_campo(client_admin: APIClient, diretor: Usuario) -> None:
    resposta = _corrigir(client_admin, diretor, email="outro@exemplo.com")

    assert resposta.status_code == 400
    assert set(resposta.json()["error"]["details"]) == {"email"}
    diretor.refresh_from_db()
    assert (diretor.nome, diretor.email) == (ANTERIOR, "bia@exemplo.com")


@pytest.mark.django_db
def test_so_o_admin_corrige(client_diretor: APIClient, admin: Usuario, diretor: Usuario) -> None:
    assert _corrigir(client_diretor, admin).status_code == 403
    assert _corrigir(client_diretor, diretor).status_code == 403
    assert _corrigir(APIClient(), diretor).status_code == 401
    with pytest.raises(BusinessError, match="Só o admin"):
        correcao.corrigir_nome(ator=diretor, usuario_id=admin.id, nome=NOVO)


@pytest.mark.django_db
def test_conta_que_nao_existe_responde_404(client_admin: APIClient) -> None:
    resposta = client_admin.post(f"{USUARIOS}019a0000-0000-7000-8000-000000000000/nome/", {"nome": NOVO})

    assert resposta.status_code == 404


@pytest.mark.django_db
@pytest.mark.parametrize("situacao", list(Situacao))
def test_a_acao_aparece_so_onde_a_rota_aceita(client_admin: APIClient, situacao: Situacao) -> None:
    alvo = criar_diretor("edu", situacao)
    oferecida = next(u for u in client_admin.get(USUARIOS).json() if u["id"] == str(alvo.id))["acoes"]

    assert ("corrigir_nome" in oferecida) is (_corrigir(client_admin, alvo).status_code == 200)


@pytest.mark.django_db(transaction=True)
def test_se_quem_trata_o_evento_falha_o_nome_nao_muda(tratadores_de_eventos: None) -> None:
    admin, diretor = _admin("adm.a"), criar_diretor("bia")
    mail.outbox.clear()

    def falhar(evento: Any) -> None:
        raise RuntimeError("falhou")

    events.subscribe(public.NomeDoUsuarioTrocado, falhar)
    with pytest.raises(RuntimeError):
        correcao.corrigir_nome(ator=admin, usuario_id=diretor.id, nome=NOVO)

    diretor.refresh_from_db()
    assert (diretor.nome, _acoes(diretor), mail.outbox) == (ANTERIOR, [], [])


@pytest.mark.django_db(transaction=True)
def test_o_admin_que_acabou_de_perder_o_papel_nao_corrige() -> None:
    a, b, diretor = _admin("adm.a"), _admin("adm.b"), criar_diretor("bia")

    segunda = cruzar(
        lambda: usuarios.remover_admin(ator=a, usuario_id=b.id),
        lambda: correcao.corrigir_nome(ator=b, usuario_id=diretor.id, nome=NOVO),
    )

    assert segunda == "PERMISSION_DENIED"
    diretor.refresh_from_db()
    assert diretor.nome == ANTERIOR


def _admin(nome_de_usuario: str) -> Usuario:
    usuario = criar_diretor(nome_de_usuario)
    usuario.tornar_admin()
    usuario.save(update_fields=["admin"])
    return usuario
