"""O comando do servidor, para quem perdeu a senha e o e-mail: a única troca que dispensa a senha (RN-041)."""

import re
from collections.abc import Iterator
from io import StringIO
from unittest import mock

import pytest
from django.core import mail
from django.core.management import CommandError, call_command
from rest_framework.test import APIClient

from acesso.models import Situacao, TrocaDeEmail, Usuario
from acesso.tests.conftest import SENHA, criar_diretor
from auditoria import public as auditoria

pytestmark = pytest.mark.django_db

TROCAS = "/api/v1/acesso/trocas-de-email/"
ANTIGO = "bia@exemplo.com"
NOVO = "beatriz@novo.exemplo"


@pytest.fixture(autouse=True)
def _executar_na_hora_o_que_roda_depois_do_commit() -> Iterator[None]:
    with mock.patch("django.db.transaction.on_commit", side_effect=lambda funcao, **_: funcao()):
        yield


def _rodar(
    nome_de_usuario: str = "bia",
    digitado: tuple[str, str] = (NOVO, NOVO),
    de_novo: str = "bia",
    saida: StringIO | None = None,
) -> str:
    mail.outbox.clear()
    saida = saida or StringIO()
    with mock.patch("builtins.input", side_effect=[*digitado, de_novo]):
        call_command("trocar_email", nome_de_usuario, stdout=saida)
    return saida.getvalue()


def _token() -> str:
    corpo = next(m.body for m in mail.outbox if m.to == [NOVO])
    achado = re.search(r"/confirmar-email/(\S+)", str(corpo))
    assert achado
    return achado.group(1)


def test_o_comando_avisa_os_dois_enderecos_audita_e_nao_muda_nada(diretor: Usuario) -> None:
    saida = _rodar("BIA")

    assert sorted(m.to[0] for m in mail.outbox) == sorted([ANTIGO, NOVO])
    antigo = next(m for m in mail.outbox if m.to == [ANTIGO])
    assert NOVO not in antigo.body
    diretor.refresh_from_db()
    assert diretor.email == ANTIGO
    troca = TrocaDeEmail.objects.get()
    assert troca.pedida_por is None
    (registro,) = auditoria.historico_do_item("usuario", diretor.id)
    assert (registro.acao, registro.ator_id) == ("TROCA_DE_EMAIL_PELO_SERVIDOR", None)
    assert registro.dados == {"troca_id": str(troca.id)}
    for pessoal in (NOVO, _token()):
        assert pessoal not in saida


def test_o_comando_mostra_de_quem_e_a_conta_antes_de_pedir_qualquer_coisa(diretor: Usuario) -> None:
    saida = StringIO()
    visto: list[str] = []

    def digitar(_pergunta: str) -> str:
        visto.append(saida.getvalue())
        return [NOVO, NOVO, "bia"][len(visto) - 1]

    with mock.patch("builtins.input", side_effect=digitar):
        call_command("trocar_email", "bia", stdout=saida)

    assert diretor.nome in visto[0]
    assert ANTIGO in visto[0]


@pytest.mark.parametrize("de_novo", ["bi", "", "dani", ANTIGO])
def test_sem_repetir_o_nome_de_usuario_nada_e_gravado(diretor: Usuario, de_novo: str) -> None:
    """O nome mostrado não é o da pessoa que pediu ajuda: aqui o operador ainda desiste."""
    criar_diretor("dani")

    with pytest.raises(CommandError, match=r"não confere.*Nada foi pedido"):
        _rodar(de_novo=de_novo)

    assert mail.outbox == []
    assert not TrocaDeEmail.objects.exists()
    assert list(auditoria.historico_do_item("usuario", diretor.id)) == []


def test_o_nome_da_conta_nao_mexe_no_terminal(diretor: Usuario) -> None:
    """Um nome antigo pode ter um comando de terminal, que esconderia de quem é a conta."""
    Usuario.objects.filter(pk=diretor.pk).update(nome="Ana\x1b[2K\u202eaiB")

    saida = _rodar()

    assert "\x1b" not in saida
    assert "\u202e" not in saida
    assert "Ana" in saida


def test_o_link_do_servidor_dispensa_a_senha_e_a_tela_sabe_disso(diretor: Usuario) -> None:
    diretor.set_unusable_password()
    diretor.save(update_fields=["password"])
    _rodar()
    token = _token()

    consulta = APIClient().post(f"{TROCAS}consultar/", {"token": token})
    assert consulta.json() == {"exige_senha": False, "email_novo": NOVO}
    mail.outbox.clear()

    assert APIClient().post(f"{TROCAS}confirmar/", {"token": token}).status_code == 204

    diretor.refresh_from_db()
    assert diretor.email == NOVO
    assert [m.to for m in mail.outbox] == [[ANTIGO]]


def test_o_pedido_do_admin_depois_do_comando_volta_a_exigir_a_senha(
    client_admin: APIClient, diretor: Usuario
) -> None:
    """O admin não aproveita a dispensa: o pedido dele cancela o do servidor."""
    _rodar()
    do_servidor = _token()
    mail.outbox.clear()
    client_admin.post(f"/api/v1/acesso/usuarios/{diretor.id}/trocar-email/", {"email": NOVO})
    do_admin = _token()

    respostas = [
        APIClient().post(f"{TROCAS}confirmar/", {"token": token}) for token in (do_servidor, do_admin)
    ]

    assert [r.json()["error"]["code"] for r in respostas] == ["LINK_INVALIDO", "VALIDATION_ERROR"]
    diretor.refresh_from_db()
    assert diretor.email == ANTIGO


@pytest.mark.parametrize(
    ("nome_de_usuario", "digitado", "motivo"),
    [
        ("ninguem", (NOVO, NOVO), "Não existe conta"),
        ("dani", (NOVO, NOVO), "Só conta ativa"),
        ("bia", (NOVO, "beatris@novo.exemplo"), "não conferem"),
        ("bia", ("sem-arroba", "sem-arroba"), "e-mail válido"),
        ("bia", ("dani@exemplo.com", "dani@exemplo.com"), "já está em uso"),
    ],
)
def test_o_que_o_comando_recusa(
    diretor: Usuario, nome_de_usuario: str, digitado: tuple[str, str], motivo: str
) -> None:
    criar_diretor("dani", Situacao.INATIVO)

    with pytest.raises(CommandError, match=motivo) as erro:
        _rodar(nome_de_usuario, digitado)

    assert "@" not in str(erro.value)
    assert mail.outbox == []
    assert not TrocaDeEmail.objects.exists()


def test_o_endereco_nao_e_aceito_como_argumento(diretor: Usuario) -> None:
    with pytest.raises((CommandError, TypeError)):
        call_command("trocar_email", "bia", NOVO)
    with pytest.raises((CommandError, TypeError)):
        call_command("trocar_email", "bia", email=NOVO, senha=SENHA)
