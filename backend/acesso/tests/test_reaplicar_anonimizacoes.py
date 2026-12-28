"""Restaurar uma cópia não traz de volta quem foi anonimizado depois dela (RF-184)."""

import io
import uuid
from datetime import UTC, datetime
from typing import Any
from unittest import mock

import pytest
from django.core.management import CommandError, call_command
from django.db import connection

from acesso import public
from acesso.domain.anonimizacao import marcadores
from acesso.models import ModoDeEntrada, SessaoDoAplicativo, Situacao, TrocaDeEmail, Usuario
from acesso.services import sessao_do_aplicativo
from acesso.tests.conftest import criar_diretor
from auditoria import public as auditoria
from kernel import events

pytestmark = pytest.mark.django_db

EM = datetime(2026, 3, 10, 12, 30, 15, 123456, tzinfo=UTC)
QUANDO = "2026-03-10T12:30:15.123456+00:00"
NINGUEM = "019a0000-0000-7000-8000-000000000000"


def _rodar(entrada: str) -> str:
    saida = io.StringIO()
    with mock.patch("sys.stdin", io.StringIO(entrada)):
        call_command("reaplicar_anonimizacoes", stdout=saida)
    return saida.getvalue()


def _linha(usuario: Usuario) -> dict[str, Any]:
    return dict(Usuario.objects.filter(pk=usuario.pk).values().get())


def _tudo() -> tuple[list[Any], ...]:
    with connection.cursor() as cursor:
        cursor.execute("SELECT count(*) FROM auditoria_registrodeauditoria")
        registros = [cursor.fetchone()[0]]
    return (
        list(Usuario.objects.order_by("id").values()),
        list(SessaoDoAplicativo.objects.order_by("id").values()),
        list(TrocaDeEmail.objects.order_by("id").values()),
        registros,
    )


@pytest.fixture
def bia(admin: Usuario) -> Usuario:
    """Na cópia, a pessoa ainda está ativa, é admin e tem um aparelho com sessão aberta."""
    usuario = criar_diretor("bia")
    sessao_do_aplicativo.abrir(
        usuario=usuario,
        instalacao_id=uuid.uuid4(),
        plataforma="ANDROID",
        modelo="Pixel 8 da Bia",
        modo=ModoDeEntrada.SENHA,
    )
    Usuario.objects.filter(pk=usuario.pk).update(google_sub="google-da-bia", admin=True)
    TrocaDeEmail.objects.create(
        usuario=usuario, pedida_por=usuario, pedida_em=EM, expira_em=EM, email_novo="nova@exemplo.com"
    )
    usuario.refresh_from_db()
    return usuario


def test_a_conta_ativa_na_copia_e_desativada_e_anonimizada_com_a_data_original(bia: Usuario) -> None:
    saida = _rodar(f"{bia.id}|{QUANDO}\n")

    bia.refresh_from_db()
    marcador = marcadores(bia.id)
    assert (bia.nome, bia.nome_de_usuario, bia.email) == (
        marcador.nome,
        marcador.nome_de_usuario,
        marcador.email,
    )
    assert (bia.situacao, bia.admin, bia.telefone, bia.google_sub) == (Situacao.INATIVO, False, "", None)
    assert (bia.anonimizado_em, bia.has_usable_password()) == (EM, False)
    sessao = SessaoDoAplicativo.objects.get()
    assert (sessao.modelo, sessao.encerrada_em is None) == ("Aparelho removido", False)
    assert TrocaDeEmail.objects.get().email_novo == ""
    assert "Anonimizadas de novo: 1." in saida


def test_a_auditoria_registra_sem_ator_e_sem_dado(bia: Usuario) -> None:
    _rodar(f"{bia.id}|{QUANDO}\n")

    registros = {r.acao: r for r in auditoria.historico_do_item("usuario", bia.id)}
    assert {"USUARIO_DESATIVADO", "ANONIMIZACAO_REAPLICADA"} <= set(registros)
    reaplicada = registros["ANONIMIZACAO_REAPLICADA"]
    assert (reaplicada.ator_id, reaplicada.dados, reaplicada.justificativa) == (None, {}, "")
    assert registros["USUARIO_DESATIVADO"].ator_id is None


@pytest.mark.parametrize("situacao", [Situacao.INATIVO, Situacao.AGUARDANDO_VERIFICACAO])
def test_a_conta_que_na_copia_nao_estava_ativa_tambem_e_anonimizada(situacao: Situacao) -> None:
    dani = criar_diretor("dani", situacao)

    _rodar(f"{dani.id}|{QUANDO}\n")

    dani.refresh_from_db()
    assert (dani.situacao, dani.anonimizado_em) == (Situacao.INATIVO, EM)
    desativada = "USUARIO_DESATIVADO" in [r.acao for r in auditoria.historico_do_item("usuario", dani.id)]
    assert desativada is (situacao != Situacao.INATIVO)


def test_as_pendencias_que_a_copia_traz_nao_impedem(bia: Usuario, tratadores_de_eventos: None) -> None:
    """Na hora do pedido não havia nenhuma. A cópia é de antes, e recusar traria a pessoa de volta."""
    pedidas: list[Any] = []
    avisados: list[Any] = []
    events.subscribe(public.AnonimizacaoPedida, pedidas.append)
    events.subscribe(public.UsuarioDesativado, avisados.append)
    events.subscribe(public.NomeDoUsuarioTrocado, avisados.append)
    events.subscribe(public.UsuarioAnonimizado, avisados.append)

    _rodar(f"{bia.id}|{QUANDO}\n")

    assert pedidas == []
    assert [type(e) for e in avisados] == [
        public.UsuarioDesativado,
        public.NomeDoUsuarioTrocado,
        public.UsuarioAnonimizado,
    ]
    assert avisados[1].nome_anterior == "Diretor bia"


def test_rodar_de_novo_nao_muda_nada(bia: Usuario) -> None:
    _rodar(f"{bia.id}|{QUANDO}\n")
    antes = _tudo()

    saida = _rodar(f"{bia.id}|{QUANDO}\n")

    assert _tudo() == antes
    assert "Anonimizadas de novo: 0. Já estavam anonimizadas: 1." in saida


def test_a_conta_que_nao_existe_na_copia_e_contada_e_as_outras_seguem(bia: Usuario) -> None:
    outra = criar_diretor("caio")
    antes = _linha(outra)

    saida = _rodar(f"{NINGUEM}|{QUANDO}\n{bia.id}|{QUANDO}\n")

    assert "Anonimizadas de novo: 1." in saida
    assert "Não existem nesta cópia: 1." in saida
    assert _linha(outra) == antes


def test_a_saida_tem_so_contagens(bia: Usuario) -> None:
    saida = _rodar(f"{bia.id}|{QUANDO}\n")

    assert "Administradores ativos: 1." in saida
    for pessoal in ("bia", "Bia", str(bia.id), bia.id.hex, "@", "2026"):
        assert pessoal not in saida


def test_avisa_se_nao_sobrou_admin_ativo() -> None:
    """A cópia pode ser de quando a pessoa era a única admin. A anonimização vale mesmo assim."""
    unica = criar_diretor("unica")
    Usuario.objects.filter(pk=unica.pk).update(admin=True)

    saida = _rodar(f"{unica.id}|{QUANDO}\n")

    unica.refresh_from_db()
    assert unica.anonimizado_em == EM
    assert "Administradores ativos: 0." in saida
    assert "criar_admin" in saida


def test_a_lista_repetida_e_com_fim_de_linha_do_windows_e_aceita(bia: Usuario) -> None:
    saida = _rodar(f"{bia.id}|{QUANDO}\r\n\r\n{bia.id}|{QUANDO}\r\n")

    assert "Anonimizadas de novo: 1. Já estavam anonimizadas: 0." in saida


@pytest.mark.parametrize(
    "estragada",
    [
        "não é um id|2026-03-10T12:30:15+00:00",
        f"{NINGUEM}",
        f"{NINGUEM}|",
        f"{NINGUEM}|ontem",
        f"{NINGUEM}|2026-03-10T12:30:15",
        f"{NINGUEM}|{QUANDO}|Bia Souza",
    ],
)
def test_uma_linha_estragada_para_tudo_sem_mudar_nada_nem_repetir_a_linha(
    bia: Usuario, estragada: str
) -> None:
    antes = _tudo()

    with pytest.raises(CommandError, match="linha 2") as erro:
        _rodar(f"{bia.id}|{QUANDO}\n{estragada}\n")

    assert _tudo() == antes
    assert "Bia" not in str(erro.value)
    assert NINGUEM not in str(erro.value)


def test_se_uma_conta_falha_nenhuma_muda(bia: Usuario, tratadores_de_eventos: None) -> None:
    dani = criar_diretor("dani", Situacao.INATIVO)
    antes = _tudo()

    def falhar(evento: public.UsuarioAnonimizado) -> None:
        if evento.usuario_id == dani.id:
            raise RuntimeError("falhou")

    events.subscribe(public.UsuarioAnonimizado, falhar)
    with pytest.raises(RuntimeError):
        _rodar(f"{bia.id}|{QUANDO}\n{dani.id}|{QUANDO}\n")

    assert _tudo() == antes


def test_o_banco_de_uma_versao_mais_nova_e_recusado(bia: Usuario) -> None:
    """Quem roda é a versão no ar: ela não conhece os dados que uma mais nova passou a guardar."""
    antes = _tudo()
    with connection.cursor() as cursor:
        cursor.execute(
            "INSERT INTO django_migrations (app, name, applied) VALUES ('acesso', '9999_do_futuro', now())"
        )

    with pytest.raises(CommandError, match="versão mais nova"):
        _rodar(f"{bia.id}|{QUANDO}\n")

    assert _tudo() == antes
