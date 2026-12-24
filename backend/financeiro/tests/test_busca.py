"""A busca em lançamentos, cobranças da gestão, saídas e entradas (RF-172)."""

from typing import Any

import pytest

from financeiro.tests.apoio_lancamentos import Livro
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db

FIN = "/api/v1/financeiro/"


@pytest.fixture
def livro(db: None) -> Livro:
    return Livro()


def _pagina(livro: Livro, lista: str, **parametros: Any) -> dict[str, Any]:
    resposta = livro.c_fin.get(f"{FIN}{lista}/", parametros)
    assert resposta.status_code == 200, resposta.content
    corpo: dict[str, Any] = resposta.json()
    return corpo


def _ids(livro: Livro, lista: str, **parametros: Any) -> list[str]:
    return [item["id"] for item in _pagina(livro, lista, **parametros)["itens"]]


def _percorrer(livro: Livro, lista: str, **parametros: Any) -> list[str]:
    """Todas as páginas, um item por vez."""
    ids: list[str] = []
    cursor: dict[str, str] = {}
    while True:
        pagina = _pagina(livro, lista, limite=1, **cursor, **parametros)
        ids += [item["id"] for item in pagina["itens"]]
        if not pagina["tem_mais"]:
            return ids
        ultimo = pagina["itens"][-1]
        cursor = {"antes": f"{ultimo['tipo']}:{ultimo['id']}" if lista == "lancamentos" else ultimo["id"]}


def _chamar(usuario: Usuario, nome: str) -> None:
    Usuario.objects.filter(pk=usuario.pk).update(nome=nome)


def test_cobrancas_pela_descricao_com_filtros_e_cursor(livro: Livro) -> None:
    primeira = livro.cobranca(descricao="Uniforme de verão")
    livro.cobranca(descricao="Mensalidade")
    segunda = livro.cobranca(descricao="UNIFORME DE VERAO 2")
    isenta = livro.isentar(livro.cobranca(descricao="Verão isento"))

    esperadas = [str(isenta.id), str(segunda.id), str(primeira.id)]
    assert _ids(livro, "cobrancas", busca="verao") == esperadas
    assert _percorrer(livro, "cobrancas", busca="Verão") == esperadas
    assert _ids(livro, "cobrancas", busca="verao", situacao="ABERTA") == esperadas[1:]
    assert _ids(livro, "cobrancas", busca="verao", devedor_id=str(livro.fin.id)) == []
    assert _ids(livro, "cobrancas", busca="verao", inadimplentes=1) == []
    assert _ids(livro, "cobrancas", busca="%%") == []


def test_saidas_pela_descricao_com_filtros_e_cursor(livro: Livro) -> None:
    primeira = livro.saida(descricao="Água para o jogo")
    livro.saida(descricao="Arbitragem")
    segunda = livro.saida(descricao="agua do treino")
    livro.enviar(segunda, "300.00")

    esperadas = [str(segunda.id), str(primeira.id)]
    assert _ids(livro, "saidas", busca="ÁGUA") == esperadas
    assert _percorrer(livro, "saidas", busca="agua") == esperadas
    assert _ids(livro, "saidas", busca="agua", pendentes_envio=1) == [str(primeira.id)]
    assert _ids(livro, "saidas", busca="agua", pendentes_prestacao=1) == [str(segunda.id)]
    assert _ids(livro, "saidas", busca="__") == []


def test_entradas_pela_origem_com_filtros_e_cursor(livro: Livro) -> None:
    primeira = livro.entrada(origem="Patrocínio da padaria")
    livro.entrada(origem="Rifa")
    segunda = livro.entrada(origem="PATROCINIO do mercado")

    esperadas = [str(segunda.id), str(primeira.id)]
    assert _ids(livro, "entradas", busca="patrocinio") == esperadas
    assert _percorrer(livro, "entradas", busca="patrocínio") == esperadas
    assert _ids(livro, "entradas", busca="patrocinio", situacao="VALIDADA") == []
    assert _ids(livro, "entradas", busca="10%") == []


def test_lancamentos_pela_descricao_dos_quatro_tipos(livro: Livro) -> None:
    cobranca = livro.cobranca(descricao="Troféu da copa")
    entrada = livro.entrada(origem="Venda de trofeu")
    saida = livro.saida(descricao="TROFÉU novo")
    paga = livro.cobranca_paga()
    livro.estornar_cobranca(paga)

    achados = _ids(livro, "lancamentos", busca="trofeu")
    assert set(achados) == {str(cobranca.id), str(entrada.id), str(saida.id)}
    assert _percorrer(livro, "lancamentos", busca="trofeu") == achados
    assert _ids(livro, "lancamentos", busca="trofeu", tipo="SAIDA") == [str(saida.id)]
    assert _ids(livro, "lancamentos", busca="trofeu", estado="REALIZADO") == []
    assert _ids(livro, "lancamentos", busca="%%") == []
    # A linha do estorno mostra "Estorno de: ...": acha pelo que está escrito nela.
    do_estorno = _pagina(livro, "lancamentos", busca="estorno de: mensal")["itens"]
    assert [(i["tipo"], i["original"]["id"]) for i in do_estorno] == [("ESTORNO", str(paga.id))]


def test_lancamentos_pela_contraparte(livro: Livro) -> None:
    _chamar(livro.devedor, "João Muñoz")
    _chamar(livro.solicitante, "Célia Prado")
    cobranca = livro.cobranca(descricao="Mensalidade")
    entrada = livro.entrada(origem="Padaria do João")
    saida = livro.saida(descricao="Arbitragem")
    paga = livro.cobranca_paga()
    livro.estornar_cobranca(paga)

    do_joao = _pagina(livro, "lancamentos", busca="joao")["itens"]
    assert {i["tipo"] for i in do_joao} == {"COBRANCA", "ENTRADA", "ESTORNO"}
    assert {str(cobranca.id), str(entrada.id), str(paga.id)} <= {i["id"] for i in do_joao}
    assert all("João" in i["contraparte"] for i in do_joao)
    assert _ids(livro, "lancamentos", busca="munoz", tipo="COBRANCA") == [str(paga.id), str(cobranca.id)]
    assert _ids(livro, "lancamentos", busca="celia") == [str(saida.id)]
    # O setor também faz parte da contraparte da saída.
    assert _ids(livro, "lancamentos", busca=livro.setor.nome) == [str(saida.id)]


def test_lancamentos_nao_se_acham_por_dado_que_a_lista_nao_mostra(livro: Livro) -> None:
    livro.cobranca(descricao="Mensalidade")
    livro.saida(descricao="Arbitragem")
    _chamar(livro.devedor, "João Muñoz")

    assert _ids(livro, "lancamentos", busca=livro.devedor.email) == []
    assert _ids(livro, "lancamentos", busca=livro.devedor.nome_de_usuario) == []
    assert _ids(livro, "lancamentos", busca="exemplo.com") == []
