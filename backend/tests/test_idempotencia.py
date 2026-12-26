"""Repetir um envio de criação com a mesma chave não cria outro registro (ADR-030).

Fica em `tests/` porque cruza o `kernel` com o `financeiro`. As corridas estão em
`test_idempotencia_corridas.py`.
"""

import logging
import uuid
from datetime import timedelta
from typing import Any
from unittest import mock

import pytest
from django.db import connection, transaction
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APIClient

from auditoria.models import RegistroDeAuditoria
from financeiro.models import Entrada
from financeiro.services import avisos
from financeiro.tests.conftest import client, erro
from kernel.models import ChaveDeIdempotencia
from notificacoes.models import Notificacao
from permissoes.models import Concessao
from tests.apoio_idempotencia import (
    ENTRADAS,
    PDF,
    Cenario,
    enviar,
    nova_chave,
    pdf,
    rota_das_devolucoes,
)

pytestmark = pytest.mark.django_db

REUTILIZADA = (409, "CHAVE_DE_IDEMPOTENCIA_REUTILIZADA")


@pytest.fixture
def cenario() -> Cenario:
    return Cenario()


@pytest.fixture
def cliente(cenario: Cenario) -> APIClient:
    return client(cenario.registrador)


def _contagem() -> tuple[int, int, int]:
    """Entradas, auditorias da criação e avisos."""
    return (
        Entrada.objects.count(),
        RegistroDeAuditoria.objects.filter(acao="ENTRADA_REGISTRADA").count(),
        Notificacao.objects.filter(item_tipo="entrada").count(),
    )


# A repetição igual.


@pytest.mark.parametrize("formato", ["json", "multipart"])
def test_repetir_igual_devolve_a_mesma_resposta_sem_criar_auditar_nem_avisar(
    cenario: Cenario, cliente: APIClient, formato: str
) -> None:
    chave = nova_chave()

    def corpo() -> dict[str, Any]:
        return cenario.corpo(**({"comprovante": pdf()} if formato == "multipart" else {}))

    primeira = enviar(cliente, ENTRADAS, corpo(), chave, formato)
    depois_da_primeira = _contagem()
    segunda = enviar(cliente, ENTRADAS, corpo(), chave, formato)

    assert (primeira.status_code, segunda.status_code) == (201, 201), segunda.content
    assert segunda.content == primeira.content
    assert segunda["Content-Type"] == primeira["Content-Type"]
    assert segunda["Cache-Control"] == "no-store"
    assert depois_da_primeira[:2] == (1, 1)
    assert depois_da_primeira[2] >= 1
    assert _contagem() == depois_da_primeira


def test_a_repeticao_devolve_o_momento_da_criacao(cenario: Cenario, cliente: APIClient) -> None:
    chave = nova_chave()
    primeira = enviar(cliente, ENTRADAS, cenario.corpo(), chave)
    Entrada.objects.filter(pk=primeira.json()["id"]).update(origem="Outra origem")

    assert enviar(cliente, ENTRADAS, cenario.corpo(), chave).json() == primeira.json()


def test_repetir_a_devolucao_nao_devolve_a_sobra_duas_vezes(cenario: Cenario) -> None:
    solicitante, saida_id = cenario.saida_com_sobra()
    chave, c_sol = nova_chave(), client(solicitante)

    primeira, segunda = (
        enviar(c_sol, rota_das_devolucoes(saida_id), cenario.corpo_da_devolucao(), chave) for _ in range(2)
    )

    assert (primeira.status_code, segunda.status_code) == (201, 201), segunda.content
    assert segunda.content == primeira.content
    assert Entrada.objects.filter(saida_id=saida_id).count() == 1


def test_outra_chave_com_o_mesmo_conteudo_cria_outro_registro(cenario: Cenario, cliente: APIClient) -> None:
    ids = {enviar(cliente, ENTRADAS, cenario.corpo(), nova_chave()).json()["id"] for _ in range(2)}

    assert len(ids) == 2


# A mesma chave com outra intenção.


def test_a_mesma_chave_com_outro_conteudo_recebe_409(cenario: Cenario, cliente: APIClient) -> None:
    chave = nova_chave()
    enviar(cliente, ENTRADAS, cenario.corpo(), chave)
    antes = _contagem()

    assert erro(enviar(cliente, ENTRADAS, cenario.corpo(valor="151.00"), chave)) == REUTILIZADA
    assert _contagem() == antes


def test_a_mesma_chave_com_outro_arquivo_recebe_409(cenario: Cenario, cliente: APIClient) -> None:
    chave = nova_chave()
    enviar(cliente, ENTRADAS, cenario.corpo(comprovante=pdf()), chave, "multipart")
    antes = _contagem()

    outro = cenario.corpo(comprovante=pdf(conteudo=PDF + b"\n"))
    assert erro(enviar(cliente, ENTRADAS, outro, chave, "multipart")) == REUTILIZADA
    assert _contagem() == antes


def test_a_mesma_chave_em_outra_rota_recebe_409(cenario: Cenario) -> None:
    """O ID do item faz parte da rota: devolver a sobra de outra saída é outra intenção."""
    solicitante, saida_id = cenario.saida_com_sobra()
    _, outra_saida_id = cenario.saida_com_sobra()
    chave, c_sol = nova_chave(), client(solicitante)
    enviar(c_sol, rota_das_devolucoes(saida_id), cenario.corpo_da_devolucao(), chave)
    antes = _contagem()

    outra = enviar(c_sol, rota_das_devolucoes(outra_saida_id), cenario.corpo_da_devolucao(), chave)

    assert erro(outra) == REUTILIZADA
    assert _contagem() == antes


def test_duas_pessoas_com_a_mesma_chave_criam_cada_uma_o_seu(cenario: Cenario, cliente: APIClient) -> None:
    chave = nova_chave()
    outra_pessoa = client(cenario.novo_registrador())

    primeira = enviar(cliente, ENTRADAS, cenario.corpo(), chave)
    segunda = enviar(outra_pessoa, ENTRADAS, cenario.corpo(), chave)

    assert (primeira.status_code, segunda.status_code) == (201, 201)
    assert primeira.json()["id"] != segunda.json()["id"]
    assert ChaveDeIdempotencia.objects.filter(chave=chave).count() == 2


# Uma recusa ou falha não prende a chave.


@pytest.mark.parametrize(
    ("extra", "recusa"),
    [
        ({"valor": "abc"}, (400, "VALIDATION_ERROR")),
        ({"valor": "0.00"}, (422, "VALOR_INVALIDO")),
    ],
)
def test_depois_de_uma_recusa_a_mesma_chave_cria(
    cenario: Cenario, cliente: APIClient, extra: dict[str, Any], recusa: tuple[int, str]
) -> None:
    chave = nova_chave()

    assert erro(enviar(cliente, ENTRADAS, cenario.corpo(**extra), chave)) == recusa
    assert not ChaveDeIdempotencia.objects.exists()
    assert enviar(cliente, ENTRADAS, cenario.corpo(), chave).status_code == 201


def test_depois_de_um_erro_no_meio_da_gravacao_a_mesma_chave_cria(
    cenario: Cenario, cliente: APIClient
) -> None:
    chave = nova_chave()
    with mock.patch.object(avisos, "entrada_registrada", side_effect=RuntimeError("falha")):
        assert erro(enviar(cliente, ENTRADAS, cenario.corpo(), chave)) == (500, "INTERNAL_ERROR")
    assert _contagem() == (0, 0, 0)
    assert not ChaveDeIdempotencia.objects.exists()

    assert enviar(cliente, ENTRADAS, cenario.corpo(), chave).status_code == 201
    assert _contagem()[:2] == (1, 1)


def test_recusado_no_item_a_mesma_chave_cria_no_item_certo(cenario: Cenario) -> None:
    """403 e 404 do serviço, que só ele confere: a chave não fica presa à rota que recusou."""
    solicitante, saida_id = cenario.saida_com_sobra()
    _, saida_de_outra_pessoa = cenario.saida_com_sobra()
    chave, c_sol = nova_chave(), client(solicitante)

    def devolver(item: uuid.UUID) -> Any:
        return enviar(c_sol, rota_das_devolucoes(item), cenario.corpo_da_devolucao(), chave)

    assert erro(devolver(saida_de_outra_pessoa)) == (403, "SO_O_SOLICITANTE")
    assert erro(devolver(uuid.uuid4())) == (404, "NOT_FOUND")
    assert not ChaveDeIdempotencia.objects.exists()

    assert devolver(saida_id).status_code == 201


@pytest.mark.django_db(transaction=True)
def test_um_erro_depois_do_commit_nao_faz_a_repeticao_criar_de_novo(cenario: Cenario) -> None:
    """O 500 pode sair com tudo gravado: a repetição devolve o registro, e não cria outro."""
    cliente, chave = client(cenario.registrador), nova_chave()

    def falhar_depois_do_commit(_entrada: Entrada) -> None:
        def falhar() -> None:
            raise RuntimeError("falha depois do commit")

        transaction.on_commit(falhar)

    with mock.patch.object(avisos, "entrada_registrada", falhar_depois_do_commit):
        assert enviar(cliente, ENTRADAS, cenario.corpo(), chave).status_code == 500
    gravada = Entrada.objects.get()

    repetida = enviar(cliente, ENTRADAS, cenario.corpo(), chave)

    assert repetida.status_code == 201
    assert repetida.json()["id"] == str(gravada.id)
    assert _contagem()[:2] == (1, 1)


# O cabeçalho.


def test_sem_o_cabecalho_nada_muda(cenario: Cenario, cliente: APIClient) -> None:
    with CaptureQueriesContext(connection) as consultas:
        respostas = [enviar(cliente, ENTRADAS, cenario.corpo(), None) for _ in range(2)]

    assert [r.status_code for r in respostas] == [201, 201]
    assert Entrada.objects.count() == 2
    assert "kernel_chavedeidempotencia" not in str(consultas.captured_queries)


@pytest.mark.parametrize("valor", ["", "abc", "123", "{019a0000-0000-7000-8000-000000000000}"])
def test_chave_que_nao_e_uuid_recebe_400_sem_gravar(cenario: Cenario, cliente: APIClient, valor: str) -> None:
    resposta = enviar(cliente, ENTRADAS, cenario.corpo(), valor)

    assert erro(resposta) == (400, "VALIDATION_ERROR")
    assert "Idempotency-Key" in resposta.json()["error"]["details"]
    assert not Entrada.objects.exists()


def test_a_caixa_das_letras_da_chave_nao_conta(cenario: Cenario, cliente: APIClient) -> None:
    chave = nova_chave()

    primeira = enviar(cliente, ENTRADAS, cenario.corpo(), chave.upper())
    segunda = enviar(cliente, ENTRADAS, cenario.corpo(), chave)

    assert primeira.status_code == 201
    assert segunda.content == primeira.content


def test_corpo_malformado_com_chave_recebe_400_sem_gravar_a_chave(cliente: APIClient) -> None:
    resposta = cliente.generic(
        "POST", ENTRADAS, "{", content_type="application/json", headers={"Idempotency-Key": nova_chave()}
    )

    assert resposta.status_code == 400
    assert not ChaveDeIdempotencia.objects.exists()


# Quem perdeu o acesso não recebe a resposta guardada.


@pytest.mark.parametrize(("perda", "codigo"), [("sessao", 401), ("permissao", 403)])
def test_quem_perdeu_o_acesso_nao_recebe_a_resposta_guardada(
    cenario: Cenario, cliente: APIClient, perda: str, codigo: int
) -> None:
    chave = nova_chave()
    assert enviar(cliente, ENTRADAS, cenario.corpo(), chave).status_code == 201
    if perda == "sessao":
        cliente.logout()
    else:
        Concessao.objects.filter(usuario_id=cenario.registrador.id).delete()

    assert enviar(cliente, ENTRADAS, cenario.corpo(), chave).status_code == codigo


# O que fica guardado.


def test_a_linha_guarda_a_resposta_e_o_corpo_nao_vai_para_log_nem_auditoria(
    cenario: Cenario, cliente: APIClient, caplog: pytest.LogCaptureFixture
) -> None:
    chave = nova_chave()
    corpo = cenario.corpo(evidencia_texto="texto-que-nao-pode-vazar")
    with caplog.at_level(logging.DEBUG):
        resposta = enviar(cliente, ENTRADAS, corpo, chave)
        enviar(cliente, ENTRADAS, corpo, chave)
        enviar(cliente, ENTRADAS, {**corpo, "valor": "9.00"}, chave)

    linha = ChaveDeIdempotencia.objects.get()
    assert (linha.usuario_id, str(linha.chave), linha.rota) == (cenario.registrador.id, chave, ENTRADAS)
    assert (linha.codigo, linha.corpo) == (201, resposta.content.decode())
    assert len(linha.resumo) == 64
    assert "texto-que-nao-pode-vazar" in str(linha.corpo)
    assert "texto-que-nao-pode-vazar" not in caplog.text
    assert "texto-que-nao-pode-vazar" not in str(list(RegistroDeAuditoria.objects.values()))


def test_se_a_limpeza_apaga_a_linha_antes_da_leitura_o_envio_e_reservado_de_novo(
    cenario: Cenario, cliente: APIClient
) -> None:
    chave = nova_chave()
    enviar(cliente, ENTRADAS, cenario.corpo(), chave)
    vencida = ChaveDeIdempotencia.objects.get()
    ChaveDeIdempotencia.objects.update(criada_em=vencida.criada_em - timedelta(hours=49))
    inserir = ChaveDeIdempotencia.objects.bulk_create
    insercoes: list[Any] = []

    def inserir_e_limpar(linhas: Any, **opcoes: Any) -> Any:
        insercoes.append(inserir(linhas, **opcoes))
        ChaveDeIdempotencia.objects.filter(pk=vencida.pk).delete()

    with mock.patch.object(ChaveDeIdempotencia.objects, "bulk_create", inserir_e_limpar):
        resposta = enviar(cliente, ENTRADAS, cenario.corpo(), chave)

    assert resposta.status_code == 201
    assert len(insercoes) == 2
    assert ChaveDeIdempotencia.objects.get().corpo == resposta.content.decode()
