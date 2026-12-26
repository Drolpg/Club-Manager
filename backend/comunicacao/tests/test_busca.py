"""A busca no texto e o filtro por tipo do feed (RF-172)."""

from typing import Any

import pytest

from comunicacao.services import comunicados
from tests import apoio
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db

FEED = "/api/v1/comunicacao/comunicados/"


def _publicar(papeis: dict[str, Usuario], titulo: str, texto: str, tipo: str = "COMUNICADO") -> Any:
    return comunicados.publicar(papeis["autor"].id, tipo=tipo, titulo=titulo, texto=texto).id


def _feed(usuario: Usuario, **parametros: Any) -> dict[str, Any]:
    resposta = apoio.cliente_de(usuario).get(FEED, parametros)
    assert resposta.status_code == 200, resposta.content
    corpo: dict[str, Any] = resposta.json()
    return corpo


def _ids(pagina: dict[str, Any], parte: str = "itens") -> list[str]:
    return [item["id"] for item in pagina[parte]]


def test_acha_no_titulo_e_no_texto_com_cursor(papeis: dict[str, Usuario]) -> None:
    no_texto = str(_publicar(papeis, "Aviso", "A reunião é às 10h."))
    fora = str(_publicar(papeis, "Treino", "No sábado."))
    no_titulo = str(_publicar(papeis, "REUNIAO geral", "Tragam 10% do valor."))

    leitor = papeis["leitor"]
    assert _ids(_feed(leitor, busca="reuniao")) == [no_titulo, no_texto]
    assert _ids(_feed(leitor, busca="10%")) == [no_titulo]
    assert _ids(_feed(leitor, busca="__")) == []

    pagina = _feed(leitor, busca="reunião", limite=1)
    assert (_ids(pagina), pagina["tem_mais"]) == ([no_titulo], True)
    pagina = _feed(leitor, busca="reunião", limite=1, antes=no_titulo)
    assert (_ids(pagina), pagina["tem_mais"]) == ([no_texto], False)
    assert _ids(_feed(leitor, busca="reunião", antes=fora)) == [no_texto]


def test_a_busca_e_o_tipo_valem_tambem_para_os_fixados(papeis: dict[str, Usuario]) -> None:
    fixada = _publicar(papeis, "Pauta da reunião", "Contas.", tipo="PAUTA")
    fixado = _publicar(papeis, "Regras", "Chegar cedo.")
    solta = _publicar(papeis, "Pauta extra", "Uniforme da reunião.", tipo="PAUTA")
    comunicado = _publicar(papeis, "Resumo", "Como foi a reunião.")
    for item in (fixada, fixado):
        comunicados.fixar(papeis["gerente"].id, item)

    leitor = papeis["leitor"]
    pagina = _feed(leitor, busca="reuniao")
    assert (_ids(pagina, "fixados"), _ids(pagina)) == ([str(fixada)], [str(comunicado), str(solta)])
    pagina = _feed(leitor, tipo="PAUTA")
    assert (_ids(pagina, "fixados"), _ids(pagina)) == ([str(fixada)], [str(solta)])
    pagina = _feed(leitor, tipo="COMUNICADO", busca="reuniao")
    assert (_ids(pagina, "fixados"), _ids(pagina)) == ([], [str(comunicado)])


def test_o_tipo_que_nao_existe_e_entrada_invalida(papeis: dict[str, Usuario]) -> None:
    resposta = apoio.cliente_de(papeis["leitor"]).get(FEED, {"tipo": "ATA"})

    assert resposta.status_code == 400
    assert resposta.json()["error"]["code"] == "VALIDATION_ERROR"
    assert set(resposta.json()["error"]["details"]) == {"tipo"}


def test_a_busca_nao_acha_o_despublicado_nem_para_quem_pode_ve_lo(papeis: dict[str, Usuario]) -> None:
    despublicado = _publicar(papeis, "Reunião secreta", "Nada aqui.")
    assert len(_feed(papeis["leitor"], busca="secreta")["itens"]) == 1
    comunicados.despublicar(papeis["autor"].id, despublicado, motivo="Saiu errado")

    for papel in ("leitor", "autor", "gerente", "admin"):
        pagina = _feed(papeis[papel], busca="secreta")
        assert pagina == {"fixados": [], "itens": [], "tem_mais": False}


def test_a_lista_de_despublicados_nao_tem_busca_nem_tipo(papeis: dict[str, Usuario]) -> None:
    """Os dois são só do feed: ali são ignorados, como qualquer parâmetro que a rota não conhece."""
    despublicado = _publicar(papeis, "Aviso", "Nada aqui.")
    comunicados.despublicar(papeis["autor"].id, despublicado, motivo="Saiu errado")

    resposta = apoio.cliente_de(papeis["autor"]).get(
        f"{FEED}despublicados/", {"busca": "outra coisa", "tipo": "PAUTA"}
    )

    assert resposta.status_code == 200, resposta.content
    assert _ids(resposta.json()) == [str(despublicado)]
