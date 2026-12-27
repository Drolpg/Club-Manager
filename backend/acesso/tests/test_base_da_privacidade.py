"""Restrições no banco, eventos e migrações que sustentam a troca de e-mail e a anonimização."""

import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from django.core.management import call_command
from django.db import IntegrityError, connection, transaction
from django.db.migrations.executor import MigrationExecutor
from django.db.models import ProtectedError

from acesso import public
from acesso.models import SituacaoDaTroca, TrocaDeEmail, Usuario
from acesso.tests.conftest import criar_diretor

AGORA = datetime(2026, 3, 10, 12, 0, tzinfo=UTC)
LIMPA: dict[str, Any] = {"situacao": "INATIVO", "admin": False, "telefone": "", "google_sub": None}


def _troca(usuario: Usuario, **campos: Any) -> TrocaDeEmail:
    dados: dict[str, Any] = {
        "usuario": usuario,
        "pedida_por": usuario,
        "pedida_em": AGORA,
        "expira_em": AGORA + timedelta(hours=24),
        "email_novo": "nova@exemplo.com",
    }
    dados.update(campos)
    return TrocaDeEmail.objects.create(**dados)


@pytest.mark.django_db
def test_a_troca_nasce_pendente_e_so_cabe_uma_por_conta(diretor: Usuario) -> None:
    assert _troca(diretor).situacao == SituacaoDaTroca.PENDENTE

    with pytest.raises(IntegrityError, match="troca_de_email_uma_pendente"), transaction.atomic():
        _troca(diretor, email_novo="outra@exemplo.com")


@pytest.mark.django_db
def test_as_encerradas_nao_contam_e_outra_conta_tem_a_sua(diretor: Usuario, admin: Usuario) -> None:
    for situacao in (SituacaoDaTroca.CONFIRMADA, SituacaoDaTroca.CANCELADA, SituacaoDaTroca.VENCIDA):
        _troca(diretor, situacao=situacao, email_novo="", encerrada_em=AGORA)
    _troca(diretor)
    _troca(admin)

    assert TrocaDeEmail.objects.filter(situacao=SituacaoDaTroca.PENDENTE).count() == 2


@pytest.mark.django_db
@pytest.mark.parametrize(
    "campos",
    [
        {"email_novo": ""},
        {"situacao": SituacaoDaTroca.CONFIRMADA, "encerrada_em": AGORA},
        {"situacao": SituacaoDaTroca.CANCELADA, "encerrada_em": AGORA},
        {"situacao": SituacaoDaTroca.VENCIDA, "encerrada_em": AGORA},
    ],
)
def test_o_endereco_novo_existe_so_enquanto_a_troca_esta_pendente(
    diretor: Usuario, campos: dict[str, Any]
) -> None:
    with pytest.raises(IntegrityError, match="troca_de_email_endereco_so_pendente"), transaction.atomic():
        _troca(diretor, **campos)


@pytest.mark.django_db
def test_a_conta_com_troca_nao_e_apagada(diretor: Usuario) -> None:
    _troca(diretor)

    with pytest.raises(ProtectedError):
        Usuario.objects.filter(pk=diretor.pk).delete()


@pytest.mark.django_db
def test_a_troca_nao_mostra_endereco_no_texto_dela(diretor: Usuario) -> None:
    troca = _troca(diretor, email_anterior="velha@exemplo.com")

    assert "@" not in f"{troca} {troca!r}"


@pytest.mark.django_db
def test_a_conta_marcada_como_anonimizada_e_aceita_sem_os_dados(diretor: Usuario) -> None:
    Usuario.objects.filter(pk=diretor.pk).update(anonimizado_em=AGORA, **LIMPA)

    diretor.refresh_from_db()
    assert diretor.anonimizado_em == AGORA


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("campo", "valor"),
    [("situacao", "ATIVO"), ("admin", True), ("telefone", "11988887777"), ("google_sub", "g-1")],
)
def test_o_banco_recusa_conta_anonimizada_com_dado_que_sobrou(
    diretor: Usuario, campo: str, valor: Any
) -> None:
    campos = dict(LIMPA)
    campos[campo] = valor

    with pytest.raises(IntegrityError, match="usuario_anonimizado_sem_dado"), transaction.atomic():
        Usuario.objects.filter(pk=diretor.pk).update(anonimizado_em=AGORA, **campos)


def test_os_eventos_levam_o_id_e_o_nome_anterior_nao_aparece_no_texto() -> None:
    usuario_id = uuid.UUID("019a0000-0000-7000-8000-000000000001")
    evento = public.NomeDoUsuarioTrocado(usuario_id=usuario_id, nome_anterior="Fulano de Tal")

    assert evento.nome_anterior == "Fulano de Tal"
    assert "Fulano" not in f"{evento} {evento!r}"
    assert public.AnonimizacaoPedida(usuario_id=usuario_id).usuario_id == usuario_id
    assert public.UsuarioAnonimizado(usuario_id=usuario_id).usuario_id == usuario_id
    assert {"AnonimizacaoPedida", "NomeDoUsuarioTrocado", "UsuarioAnonimizado"} <= set(public.__all__)


def _colunas(tabela: str) -> set[str]:
    with connection.cursor() as cursor:
        return {c.name for c in connection.introspection.get_table_description(cursor, tabela)}


@pytest.mark.django_db(transaction=True)
def test_as_migracoes_vao_voltam_e_vao_sem_perder_a_conta() -> None:
    criar_diretor("bia")
    try:
        MigrationExecutor(connection).migrate([("acesso", "0006_troca_de_email")])
        assert "anonimizado_em" not in _colunas("acesso_usuario")
        assert "acesso_trocadeemail" in connection.introspection.table_names()

        MigrationExecutor(connection).migrate([("acesso", "0005_telefone_opcional")])
        assert "acesso_trocadeemail" not in connection.introspection.table_names()
    finally:
        call_command("migrate", verbosity=0)

    assert "anonimizado_em" in _colunas("acesso_usuario")
    assert "acesso_trocadeemail" in connection.introspection.table_names()
    assert Usuario.objects.get().nome_de_usuario == "bia"
