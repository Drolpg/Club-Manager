"""Corrigir, trocar e anonimizar não deixam dado da pessoa em auditoria, log, fila nem tabela (RNF-26).

A procura é no banco inteiro, tabela por tabela, e não numa lista de lugares conhecidos: a tabela nova que
passar a guardar o nome de alguém aparece aqui.
"""

import io
import logging
import re
import uuid
from collections.abc import Iterator
from typing import Any
from unittest import mock

import pytest
from celery.app.task import Task
from django.core import mail
from django.core.files.storage import default_storage
from django.core.management import call_command
from django.db import connection
from django.utils import timezone
from psycopg import sql
from rest_framework.test import APIClient

from acesso import public as acesso
from kernel import events
from notificacoes.services import aparelhos
from relatorios.services import pedidos
from tests import apoio
from tests.apoio import SENHA, Usuario

pytestmark = pytest.mark.django_db

V1 = "/api/v1/"
NOME = "Quitéria Vasconcelos"
NOME_NOVO = "Quitéria Prates Vasconcelos"
EMAIL_NOVO = "quiteria@novo.exemplo"
MODELO = "Aparelho da Quitéria"
INSTALACAO = "7c1d5a2e-9b0f-4f3a-8f55-0d1c2b3a4e5f"
PUSH = "fcm:aparelho-da-pessoa"


@pytest.fixture(autouse=True)
def _executar_na_hora_o_que_roda_depois_do_commit() -> Iterator[None]:
    with mock.patch("django.db.transaction.on_commit", side_effect=lambda funcao, **_: funcao()):
        yield


@pytest.fixture
def na_fila() -> Iterator[list[str]]:
    """Tudo o que entrou na fila, com o que cada tarefa recebeu."""
    enviadas: list[str] = []
    original = Task.apply_async

    def anotar(tarefa: Any, args: Any = None, kwargs: Any = None, **opcoes: Any) -> Any:
        enviadas.append(f"{tarefa.name} {args} {kwargs} {opcoes}")
        return original(tarefa, args, kwargs, **opcoes)

    with mock.patch.object(Task, "apply_async", autospec=True, side_effect=anotar):
        yield enviadas


def _banco() -> dict[str, str]:
    """Cada tabela inteira, como texto."""
    tabelas = {}
    with connection.cursor() as cursor:
        for tabela in connection.introspection.table_names(cursor):
            consulta = sql.SQL("SELECT coalesce(string_agg(t::text, ' '), '') FROM {} AS t")
            cursor.execute(consulta.format(sql.Identifier(tabela)))
            tabelas[tabela] = cursor.fetchone()[0]
    return tabelas


def _onde_aparece(textos: dict[str, str], *valores: str) -> set[tuple[str, str]]:
    return {
        (lugar, valor)
        for lugar, texto in textos.items()
        for valor in valores
        if valor.casefold() in texto.casefold()
    }


def _entrar_no_app(pessoa: Usuario) -> None:
    resposta = APIClient().post(
        f"{V1}acesso/app/sessao/",
        {
            "identificador": pessoa.nome_de_usuario,
            "senha": SENHA,
            "aparelho": {"instalacao_id": INSTALACAO, "plataforma": "ANDROID", "modelo": MODELO},
        },
        format="json",
    )
    assert resposta.status_code == 200, resposta.content
    aparelhos.registrar(
        usuario_id=pessoa.id,
        sessao_id=uuid.UUID(resposta.json()["sessao"]["id"]),
        token_de_push=PUSH,
        plataforma="ANDROID",
    )


def _trocar_o_email(client_admin: APIClient, pessoa: Usuario) -> None:
    mail.outbox.clear()
    pedido = client_admin.post(f"{V1}acesso/usuarios/{pessoa.id}/trocar-email/", {"email": EMAIL_NOVO})
    assert pedido.status_code == 202, pedido.content
    link = next(m for m in mail.outbox if m.to == [EMAIL_NOVO])
    achado = re.search(r"/confirmar-email/(\S+)", str(link.body))
    assert achado
    confirmado = APIClient().post(
        f"{V1}acesso/trocas-de-email/confirmar/", {"token": achado.group(1), "senha": SENHA}
    )
    assert confirmado.status_code == 204, confirmado.content


def _anonimizar(client_admin: APIClient, pessoa: Usuario) -> None:
    resposta = client_admin.post(
        f"{V1}acesso/usuarios/{pessoa.id}/anonimizar/",
        {
            "pedido_em": timezone.localdate().isoformat(),
            "nome_de_usuario": pessoa.nome_de_usuario,
            "senha": SENHA,
        },
    )
    assert resposta.status_code == 200, resposta.content


def test_depois_de_anonimizar_nenhuma_tabela_tem_dado_da_pessoa(
    client_admin: APIClient, admin: Usuario, na_fila: list[str], caplog: pytest.LogCaptureFixture
) -> None:
    pessoa = apoio.criar_diretor("quiteria.v")
    apoio.dar_cargo(pessoa)
    antigo = pessoa.email
    Usuario.objects.filter(pk=pessoa.pk).update(
        nome=NOME, telefone="21977776666", google_sub="google-da-quiteria"
    )
    pessoa.refresh_from_db()
    dados = (
        NOME,
        NOME_NOVO,
        "quiteria",
        antigo,
        EMAIL_NOVO,
        "21977776666",
        MODELO,
        INSTALACAO,
        PUSH,
    )

    with caplog.at_level(logging.DEBUG):
        events.publish(acesso.CadastroConcluido(usuario_id=pessoa.id))
        _entrar_no_app(pessoa)
        antes = {lugar for lugar, _ in _onde_aparece(_banco(), *dados)}
        assert {
            "acesso_usuario",
            "acesso_sessaodoaplicativo",
            "notificacoes_notificacao",
            "notificacoes_aparelhodepush",
        } <= antes

        resposta = client_admin.post(f"{V1}acesso/usuarios/{pessoa.id}/nome/", {"nome": NOME_NOVO})
        assert resposta.status_code == 200
        with mock.patch("acesso.tasks.enviar_aviso_de_troca_concluida.delay"):
            # O aviso não saiu: a troca ainda guarda o endereço antigo quando a pessoa é anonimizada.
            _trocar_o_email(client_admin, pessoa)
        assert _onde_aparece(_banco(), antigo) == {("acesso_trocadeemail", antigo)}
        events.publish(
            acesso.CadastroConcluido(usuario_id=apoio.criar_diretor("outra").id)
        )  # um aviso que não é dela
        assert client_admin.post(f"{V1}acesso/usuarios/{pessoa.id}/desativar/").status_code == 200
        pessoa.refresh_from_db()
        _anonimizar(client_admin, pessoa)

    assert _onde_aparece(_banco(), *dados, "google-da-quiteria") == set()
    assert _onde_aparece({"log": caplog.text, "fila": "\n".join(na_fila)}, *dados) == set()
    # A prova vale só se havia o que procurar.
    assert "relatorios.retirar_arquivos" in "\n".join(na_fila)
    assert "outra" in _banco()["notificacoes_notificacao"]


def test_refazer_a_anonimizacao_numa_copia_tambem_nao_deixa_nada(
    admin: Usuario, na_fila: list[str], caplog: pytest.LogCaptureFixture
) -> None:
    pessoa = apoio.criar_diretor("quiteria.v")
    apoio.dar_cargo(pessoa)
    Usuario.objects.filter(pk=pessoa.pk).update(nome=NOME, telefone="21977776666")
    pessoa.refresh_from_db()
    _entrar_no_app(pessoa)
    events.publish(acesso.CadastroConcluido(usuario_id=pessoa.id))
    na_fila.clear()
    dados = (NOME, "quiteria", "21977776666", MODELO, INSTALACAO, PUSH)

    saida = io.StringIO()
    with (
        caplog.at_level(logging.DEBUG),
        mock.patch("sys.stdin", io.StringIO(f"{pessoa.id}|2026-03-10T12:30:15+00:00\n")),
    ):
        call_command("reaplicar_anonimizacoes", stdout=saida)

    textos = {**_banco(), "saída": saida.getvalue(), "log": caplog.text, "fila": "\n".join(na_fila)}
    assert _onde_aparece(textos, *dados) == set()


def test_o_relatorio_que_a_pessoa_tinha_pedido_some(client_admin: APIClient, admin: Usuario) -> None:
    pessoa = apoio.criar_diretor("quiteria.v")
    Usuario.objects.filter(pk=pessoa.pk).update(nome=NOME)
    apoio.dar_cargo(pessoa)
    pessoa.refresh_from_db()
    pedido = pedidos.pedir(pessoa.id, tipo="MEUS_DADOS", formato="CSV", parametros={})
    pedido.refresh_from_db()
    assert (pedido.situacao, default_storage.exists(pedido.arquivo_chave)) == ("PRONTO", True)

    assert client_admin.post(f"{V1}acesso/usuarios/{pessoa.id}/desativar/").status_code == 200
    _anonimizar(client_admin, pessoa)

    pedido.refresh_from_db()
    assert (pedido.situacao, default_storage.exists(pedido.arquivo_chave)) == ("EXPIRADO", False)
