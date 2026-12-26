"""A busca no resumo da lista de solicitações (RF-172)."""

from typing import Any

import pytest

from aprovacoes import public
from aprovacoes.models import Solicitacao
from aprovacoes.tests.conftest import SOLICITACOES, TIPO, TipoDeTeste, com_cargo, levar_a, pedido
from tests import apoio
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db


def _enviar(solicitante: Usuario, descricao: str) -> str:
    return str(public.enviar(tipo=TIPO, conteudo=pedido(descricao), solicitante_id=solicitante.id))


def _pagina(usuario: Usuario, **parametros: Any) -> dict[str, Any]:
    resposta = apoio.cliente_de(usuario).get(SOLICITACOES, parametros)
    assert resposta.status_code == 200, resposta.content
    corpo: dict[str, Any] = resposta.json()
    return corpo


def _ids(usuario: Usuario, **parametros: Any) -> list[str]:
    return [item["id"] for item in _pagina(usuario, **parametros)["itens"]]


def test_acha_no_resumo_sem_maiuscula_nem_acento(
    tipo_de_teste: TipoDeTeste, diretor_com_cargo: Usuario
) -> None:
    agua = _enviar(diretor_com_cargo, "Compra de ÁGUA mineral")
    _enviar(diretor_com_cargo, "Bolas de treino")

    # A última escreve o acento separado da letra, como alguns teclados mandam.
    for busca in ("agua", "água", "AGUA MIN", "  Água  ", "a\u0301gua"):
        assert _ids(diretor_com_cargo, busca=busca) == [agua], busca
    assert _ids(diretor_com_cargo, busca="não existe") == []


def test_curinga_digitado_e_texto(tipo_de_teste: TipoDeTeste, diretor_com_cargo: Usuario) -> None:
    porcento = _enviar(diretor_com_cargo, "Desconto de 10% no campo")
    sublinhado = _enviar(diretor_com_cargo, "Arquivo nota_fiscal")
    barra = _enviar(diretor_com_cargo, r"Caminho a\b")
    _enviar(diretor_com_cargo, "Desconto de 10 reais, nota fiscal")

    assert _ids(diretor_com_cargo, busca="10%") == [porcento]
    assert _ids(diretor_com_cargo, busca="a_f") == [sublinhado]
    assert _ids(diretor_com_cargo, busca=r"a\b") == [barra]
    assert _ids(diretor_com_cargo, busca="%%") == []
    assert _ids(diretor_com_cargo, busca="__") == []


def test_busca_so_no_resumo_da_versao_atual(tipo_de_teste: TipoDeTeste, diretor_com_cargo: Usuario) -> None:
    solicitacao = _enviar(diretor_com_cargo, "Bolas antigas")
    levar_a(Solicitacao.objects.get(pk=solicitacao), "CONTESTADA")
    resposta = apoio.cliente_de(diretor_com_cargo).post(
        f"{SOLICITACOES}{solicitacao}/reenviar/", {"conteudo": pedido("Redes novas")}, format="json"
    )
    assert resposta.status_code == 200, resposta.content

    assert _ids(diretor_com_cargo, busca="redes") == [solicitacao]
    assert _ids(diretor_com_cargo, busca="antigas") == []


def test_soma_se_aos_filtros_a_ordem_e_ao_cursor(
    tipo_de_teste: TipoDeTeste, diretor_com_cargo: Usuario
) -> None:
    outro = com_cargo("outro")
    primeira = _enviar(diretor_com_cargo, "Água 1")
    de_outro = _enviar(outro, "Água 2")
    fora = _enviar(diretor_com_cargo, "Bolas")
    ultima = _enviar(diretor_com_cargo, "Água 3")

    assert _ids(diretor_com_cargo, busca="agua") == [ultima, de_outro, primeira]
    assert _ids(diretor_com_cargo, busca="agua", minhas=1) == [ultima, primeira]
    assert _ids(diretor_com_cargo, busca="agua", situacao="RETIRADA") == []

    pagina = _pagina(diretor_com_cargo, busca="agua", limite=1)
    assert ([i["id"] for i in pagina["itens"]], pagina["tem_mais"]) == ([ultima], True)
    pagina = _pagina(diretor_com_cargo, busca="agua", limite=2, antes=ultima)
    assert ([i["id"] for i in pagina["itens"]], pagina["tem_mais"]) == ([de_outro, primeira], False)
    # O cursor pode ser de um item que a busca não acha: só diz de onde continuar.
    assert _ids(diretor_com_cargo, busca="agua", antes=fora) == [de_outro, primeira]
