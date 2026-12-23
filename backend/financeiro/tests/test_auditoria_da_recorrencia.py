"""A auditoria da recorrência diz para qual chave Pix o dinheiro vai e o que mudou na edição (RF-026, RNF-13).

Da chave entra só o identificador, e dos dados mudados só os nomes: nunca a chave, o recebedor ou a descrição.
"""

import json
from typing import Any

import pytest
from rest_framework.test import APIClient

from financeiro.domain.autorizacao import PERM_COBRANCAS_CRIAR
from financeiro.tests.conftest import (
    BASE_FIN,
    client,
    conceder_permissoes,
    garantir_categoria,
    garantir_chave_pix,
    novo_diretor,
)

pytestmark = pytest.mark.django_db

RECORRENCIAS = f"{BASE_FIN}recorrencias/"
DESCRICAO = "Mensalidade reservada da diretoria"


def _cenario() -> dict[str, Any]:
    c_admin = client(novo_diretor("admin", admin=True))
    emissor = novo_diretor("emissor")
    conceder_permissoes(emissor, PERM_COBRANCAS_CRIAR)
    categoria = garantir_categoria(c_admin)
    outra_categoria = garantir_categoria(c_admin)
    padrao = garantir_chave_pix(c_admin, padrao=True)
    secundaria = garantir_chave_pix(c_admin, padrao=False)
    pedido = {
        "categoria_id": categoria,
        "descricao": DESCRICAO,
        "valor": "200.00",
        "dia_vencimento": 10,
        "mes_vencimento": None,
        "antecedencia_dias": 10,
        "limite_de_inadimplencia": 30,
        "chave_pix_id": secundaria,
    }
    return {
        "c_admin": c_admin,
        "c_emissor": client(emissor),
        "devedor_id": str(novo_diretor("devedor").id),
        "outra_categoria": outra_categoria,
        "padrao": padrao,
        "secundaria": secundaria,
        "pedido": pedido,
    }


def _criar(cen: dict[str, Any], **mudancas: Any) -> str:
    corpo = {
        **cen["pedido"],
        "devedor_id": cen["devedor_id"],
        "periodicidade": "MENSAL",
        "a_partir_de": "2026-03-01",
        **mudancas,
    }
    resposta = cen["c_emissor"].post(RECORRENCIAS, corpo, format="json")
    assert resposta.status_code == 201, resposta.content
    return str(resposta.json()["id"])


def _editar(cen: dict[str, Any], recorrencia: str, **mudancas: Any) -> None:
    corpo = {**cen["pedido"], **mudancas}
    resposta = cen["c_emissor"].post(f"{RECORRENCIAS}{recorrencia}/editar/", corpo, format="json")
    assert resposta.status_code == 200, resposta.content


def _historico(c_admin: APIClient, recorrencia: str) -> list[dict[str, Any]]:
    resposta = c_admin.get(f"{RECORRENCIAS}{recorrencia}/historico/")
    assert resposta.status_code == 200, resposta.content
    registros: list[dict[str, Any]] = resposta.json()
    return registros


def _dados(cen: dict[str, Any], recorrencia: str, acao: str) -> dict[str, Any]:
    (registro,) = [r for r in _historico(cen["c_admin"], recorrencia) if r["acao"] == acao]
    dados: dict[str, Any] = registro["dados"]
    return dados


def _edicao(cen: dict[str, Any], **mudancas: Any) -> dict[str, Any]:
    recorrencia = _criar(cen)
    _editar(cen, recorrencia, **mudancas)
    return _dados(cen, recorrencia, "RECORRENCIA_ALTERADA")


@pytest.mark.parametrize(("escolhida", "esperada"), [("secundaria", "secundaria"), (None, "padrao")])
def test_a_criacao_registra_a_chave_de_destino(escolhida: str | None, esperada: str) -> None:
    cen = _cenario()

    recorrencia = _criar(cen, chave_pix_id=cen[escolhida] if escolhida else None)

    dados = _dados(cen, recorrencia, "RECORRENCIA_CRIADA")
    assert dados == {
        "devedor_id": cen["devedor_id"],
        "periodicidade": "MENSAL",
        "valor": "200.00",
        "chave_pix_id": cen[esperada],
    }


@pytest.mark.parametrize(
    ("campo", "valor"),
    [
        ("descricao", "Outra descrição reservada"),
        ("valor", "250.00"),
        ("dia_vencimento", 15),
        ("antecedencia_dias", 5),
        ("limite_de_inadimplencia", 45),
    ],
)
def test_um_dado_mudado(campo: str, valor: object) -> None:
    cen = _cenario()

    dados = _edicao(cen, **{campo: valor})

    assert dados["campos_alterados"] == [campo]
    assert dados["chave_pix_id"] == cen["secundaria"]
    assert set(dados) == {"valor", "dia_vencimento", "chave_pix_id", "campos_alterados"}


def test_a_categoria_mudada() -> None:
    cen = _cenario()

    dados = _edicao(cen, categoria_id=cen["outra_categoria"])

    assert dados["campos_alterados"] == ["categoria_id"]


def test_o_mes_da_recorrencia_anual_mudado() -> None:
    cen = _cenario()
    recorrencia = _criar(cen, periodicidade="ANUAL", mes_vencimento=3)

    _editar(cen, recorrencia, mes_vencimento=4)

    assert _dados(cen, recorrencia, "RECORRENCIA_ALTERADA")["campos_alterados"] == ["mes_vencimento"]


def test_a_troca_da_chave_fica_registrada_pelo_identificador() -> None:
    cen = _cenario()

    dados = _edicao(cen, chave_pix_id=cen["padrao"])

    assert dados["campos_alterados"] == ["chave_pix_id"]
    assert dados["chave_pix_id"] == cen["padrao"]


def test_editar_sem_informar_a_chave_leva_a_padrao_e_isso_fica_registrado() -> None:
    cen = _cenario()

    dados = _edicao(cen, chave_pix_id=None)

    assert dados["campos_alterados"] == ["chave_pix_id"]
    assert dados["chave_pix_id"] == cen["padrao"]


def test_varios_dados_mudados() -> None:
    cen = _cenario()

    dados = _edicao(cen, valor="300.00", dia_vencimento=20, chave_pix_id=cen["padrao"])

    assert dados["campos_alterados"] == ["valor", "dia_vencimento", "chave_pix_id"]
    assert (dados["valor"], dados["dia_vencimento"]) == ("300.00", 20)


@pytest.mark.parametrize("mudancas", [{}, {"valor": "200"}, {"descricao": f"  {DESCRICAO}  "}])
def test_edicao_que_nao_muda_nada_registra_a_lista_vazia(mudancas: dict[str, str]) -> None:
    cen = _cenario()

    assert _edicao(cen, **mudancas)["campos_alterados"] == []


def test_nem_a_chave_nem_o_recebedor_nem_a_descricao_aparecem() -> None:
    cen = _cenario()
    recorrencia = _criar(cen)
    _editar(cen, recorrencia, descricao="Outra descrição reservada", chave_pix_id=cen["padrao"])

    registrado = json.dumps([r["dados"] for r in _historico(cen["c_admin"], recorrencia)], ensure_ascii=False)

    chaves = cen["c_admin"].get(f"{BASE_FIN}chaves-pix/").json()
    proibidos = [DESCRICAO, "Outra descrição reservada", "Clube Teste"] + [c["chave"] for c in chaves]
    assert not [valor for valor in proibidos if valor in registrado]
    assert "@clube.local" not in registrado


def test_a_desativacao_nao_muda_o_registro() -> None:
    cen = _cenario()
    recorrencia = _criar(cen)
    resposta = cen["c_emissor"].post(f"{RECORRENCIAS}{recorrencia}/desativar/", {}, format="json")
    assert resposta.status_code == 200, resposta.content

    assert not _dados(cen, recorrencia, "RECORRENCIA_DESATIVADA")
