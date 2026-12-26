"""O complemento a enviar no detalhe da saída (ADR-026; RF-128, RNF-16).

A API informa o complemento aprovado que ainda não teve envio, para que o app não escolha nada no
aparelho. O campo acompanha os mesmos fatos que liberam o envio em `acoes`: não é nulo exatamente quando o
envio está liberado por um complemento. É um complemento de cada vez: o segundo só é pedido depois do envio do
primeiro.
"""

from typing import Any

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import connection
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APIClient

from financeiro.domain.autorizacao import PERM_GASTOS_APROVAR, PERM_SAIDAS_ENVIAR, PERM_SAIDAS_LIQUIDAR
from financeiro.models import CategoriaFinanceira
from financeiro.tests.conftest import (
    BASE_APROV,
    BASE_FIN,
    client,
    conceder_permissoes,
    garantir_motivo,
    novo_diretor,
)
from permissoes import public as permissoes
from tests.apoio import versao_atual_de

pytestmark = pytest.mark.django_db

_PDF = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n"


def _pdf(nome: str) -> SimpleUploadedFile:
    return SimpleUploadedFile(nome, _PDF, content_type="application/pdf")


def _aprovar(c_aprov: APIClient, solicitacao_id: str, motivo_id: str) -> None:
    resposta = c_aprov.post(
        f"{BASE_APROV}solicitacoes/{solicitacao_id}/aprovar/",
        {"motivo_id": motivo_id, "texto": "Aprovado", "versao": versao_atual_de(solicitacao_id)},
        format="json",
    )
    assert resposta.status_code == 200, resposta.content


def _detalhe(cliente: APIClient, saida_id: str) -> dict[str, Any]:
    resposta = cliente.get(f"{BASE_FIN}saidas/{saida_id}/")
    assert resposta.status_code == 200, resposta.content
    dados: dict[str, Any] = resposta.json()
    return dados


def _inserts_auditoria(consultas: CaptureQueriesContext) -> list[str]:
    return [
        consulta["sql"]
        for consulta in consultas.captured_queries
        if consulta["sql"].lstrip().upper().startswith("INSERT") and "auditoria" in consulta["sql"]
    ]


def _conferir(ctx: dict[str, Any], saida_id: str) -> dict[str, Any] | None:
    """Confere o campo contra o `acoes` de quem envia e de quem só lê, e devolve o complemento a enviar."""
    with CaptureQueriesContext(connection) as consultas:
        de_quem_envia = _detalhe(ctx["c_env"], saida_id)
        de_quem_le = _detalhe(ctx["c_leitor"], saida_id)
    assert _inserts_auditoria(consultas) == []

    complemento = de_quem_envia["complemento_a_enviar"]
    liberado_por_complemento = (
        "enviar_recurso" in de_quem_envia["acoes"] and de_quem_envia["situacao"] != "AGUARDANDO_ENVIO"
    )
    assert (complemento is not None) == liberado_por_complemento
    assert de_quem_le["complemento_a_enviar"] == complemento
    assert "enviar_recurso" not in de_quem_le["acoes"]
    resultado: dict[str, Any] | None = complemento
    return resultado


def _pedir_complemento(ctx: dict[str, Any], saida_id: str, valor: str) -> dict[str, Any]:
    resposta = ctx["c_sol"].post(
        f"{BASE_FIN}saidas/{saida_id}/complementos/",
        {"itens": [{"descricao": "Diferença", "valor": valor}]},
        format="json",
    )
    assert resposta.status_code == 201, resposta.content
    dados: dict[str, Any] = resposta.json()
    return dados


def _cenario() -> dict[str, Any]:
    admin = novo_diretor("cae_adm", admin=True)
    sol = novo_diretor("cae_sol")
    aprov = novo_diretor("cae_apr")
    env = novo_diretor("cae_env")
    liq = novo_diretor("cae_liq")
    leitor = novo_diretor("cae_lei")
    conceder_permissoes(sol)
    conceder_permissoes(leitor)
    conceder_permissoes(aprov, PERM_GASTOS_APROVAR)
    conceder_permissoes(env, PERM_SAIDAS_ENVIAR)
    conceder_permissoes(liq, PERM_SAIDAS_LIQUIDAR)
    c_admin = client(admin)
    return {
        "c_sol": client(sol),
        "c_aprov": client(aprov),
        "c_env": client(env),
        "c_liq": client(liq),
        "c_leitor": client(leitor),
        "categoria_id": str(CategoriaFinanceira.objects.get(nome="Transporte", natureza="SAIDA").id),
        "setor_id": str(permissoes.listar_setores_ativos()[0].id),
        "motivo_aprovar": garantir_motivo(c_admin, "solicitacao.aprovar"),
    }


def test_complemento_a_enviar_acompanha_o_envio_liberado_por_complemento() -> None:
    ctx = _cenario()
    gasto = ctx["c_sol"].post(
        f"{BASE_FIN}gastos/",
        {
            "descricao": "Viagem do time",
            "categoria_id": ctx["categoria_id"],
            "setor_id": ctx["setor_id"],
            "itens": [{"descricao": "Passagens", "valor": "100.00"}],
        },
        format="json",
    )
    assert gasto.status_code == 201, gasto.content
    _aprovar(ctx["c_aprov"], gasto.json()["id"], ctx["motivo_aprovar"])
    saida_id = ctx["c_env"].get(f"{BASE_FIN}saidas/?pendentes_envio=1").json()["itens"][0]["id"]

    # Aguardando o envio inicial: o envio está liberado, mas não por complemento.
    assert _conferir(ctx, saida_id) is None
    assert "enviar_recurso" in _detalhe(ctx["c_env"], saida_id)["acoes"]

    envio = ctx["c_env"].post(
        f"{BASE_FIN}saidas/{saida_id}/envios/",
        {"valor": "100.00", "comprovante": _pdf("envio.pdf")},
        format="multipart",
    )
    assert envio.status_code == 201, envio.content
    assert envio.json()["complemento_a_enviar"] is None
    assert _conferir(ctx, saida_id) is None

    prestacao = ctx["c_sol"].post(
        f"{BASE_FIN}saidas/{saida_id}/prestacoes/",
        {"valor": "160.00", "descricao": "Tarifa subiu"},
        format="json",
    )
    assert prestacao.status_code == 201, prestacao.content
    assert prestacao.json()["complemento_a_enviar"] is None
    assert _conferir(ctx, saida_id) is None

    primeiro = _pedir_complemento(ctx, saida_id, "30.00")
    assert _conferir(ctx, saida_id) is None

    _aprovar(ctx["c_aprov"], primeiro["solicitacao_id"], ctx["motivo_aprovar"])
    assert _conferir(ctx, saida_id) == {"id": primeiro["id"], "valor": "30.00"}

    # Um segundo pedido é recusado enquanto o primeiro, já aprovado, espera o envio.
    cedo = ctx["c_sol"].post(
        f"{BASE_FIN}saidas/{saida_id}/complementos/",
        {"itens": [{"descricao": "Diferença", "valor": "30.00"}]},
        format="json",
    )
    assert cedo.status_code == 422, cedo.content
    assert cedo.json()["error"]["code"] == "COMPLEMENTO_JA_EM_ANDAMENTO"
    assert _conferir(ctx, saida_id) == {"id": primeiro["id"], "valor": "30.00"}

    envio_primeiro = ctx["c_env"].post(
        f"{BASE_FIN}saidas/{saida_id}/envios/",
        {"valor": "30.00", "complemento_id": primeiro["id"], "comprovante": _pdf("comp1.pdf")},
        format="multipart",
    )
    assert envio_primeiro.status_code == 201, envio_primeiro.content
    assert envio_primeiro.json()["complemento_a_enviar"] is None

    segundo = _pedir_complemento(ctx, saida_id, "30.00")
    assert _conferir(ctx, saida_id) is None
    _aprovar(ctx["c_aprov"], segundo["solicitacao_id"], ctx["motivo_aprovar"])
    assert _conferir(ctx, saida_id) == {"id": segundo["id"], "valor": "30.00"}

    envio_segundo = ctx["c_env"].post(
        f"{BASE_FIN}saidas/{saida_id}/envios/",
        {"valor": "30.00", "complemento_id": segundo["id"], "comprovante": _pdf("comp2.pdf")},
        format="multipart",
    )
    assert envio_segundo.status_code == 201, envio_segundo.content
    assert _conferir(ctx, saida_id) is None

    liquidacao = ctx["c_liq"].post(f"{BASE_FIN}saidas/{saida_id}/liquidar/", {}, format="json")
    assert liquidacao.status_code == 200, liquidacao.content
    assert liquidacao.json()["situacao"] == "LIQUIDADA"
    assert liquidacao.json()["complemento_a_enviar"] is None
    assert _conferir(ctx, saida_id) is None


def test_complemento_a_enviar_e_o_que_o_envio_aceita() -> None:
    ctx = _cenario()
    gasto = ctx["c_sol"].post(
        f"{BASE_FIN}gastos/",
        {
            "descricao": "Material de campo",
            "categoria_id": ctx["categoria_id"],
            "setor_id": ctx["setor_id"],
            "itens": [{"descricao": "Cones", "valor": "50.00"}],
        },
        format="json",
    )
    _aprovar(ctx["c_aprov"], gasto.json()["id"], ctx["motivo_aprovar"])
    saida_id = ctx["c_env"].get(f"{BASE_FIN}saidas/?pendentes_envio=1").json()["itens"][0]["id"]
    ctx["c_env"].post(
        f"{BASE_FIN}saidas/{saida_id}/envios/",
        {"valor": "50.00", "comprovante": _pdf("envio.pdf")},
        format="multipart",
    )
    ctx["c_sol"].post(
        f"{BASE_FIN}saidas/{saida_id}/prestacoes/",
        {"valor": "70.00", "descricao": "Mais cones"},
        format="json",
    )
    complemento = _pedir_complemento(ctx, saida_id, "20.00")
    _aprovar(ctx["c_aprov"], complemento["solicitacao_id"], ctx["motivo_aprovar"])

    a_enviar = _conferir(ctx, saida_id)
    assert a_enviar is not None
    # Sem o complemento informado, o envio fora do início é recusado; com ele, é aceito.
    sem_complemento = ctx["c_env"].post(
        f"{BASE_FIN}saidas/{saida_id}/envios/",
        {"valor": "20.00", "comprovante": _pdf("sem.pdf")},
        format="multipart",
    )
    assert sem_complemento.status_code == 422
    assert sem_complemento.json()["error"]["code"] == "NAO_AGUARDA_ENVIO"
    com_complemento = ctx["c_env"].post(
        f"{BASE_FIN}saidas/{saida_id}/envios/",
        {"valor": a_enviar["valor"], "complemento_id": a_enviar["id"], "comprovante": _pdf("com.pdf")},
        format="multipart",
    )
    assert com_complemento.status_code == 201, com_complemento.content
    assert com_complemento.json()["complemento_a_enviar"] is None
