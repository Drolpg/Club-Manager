"""CA-18: fronteiras de `marca` com os demais módulos e isolamento do domínio puro."""

import grimp
import pytest

_DE_BAIXO = ("permissoes", "auditoria")
_NAO_IMPORTADOS = ("acesso", "notificacoes", "aprovacoes", "comunicacao", "financeiro", "eventos")
_FRAMEWORKS = ("django", "rest_framework", "celery", "drf_spectacular", "PIL")
_TODOS = ("marca", *_DE_BAIXO, *_NAO_IMPORTADOS)


@pytest.fixture(scope="module")
def grafo() -> grimp.ImportGraph:
    return grimp.build_graph(*_TODOS, include_external_packages=True)


def _importados_por(grafo: grimp.ImportGraph, pacote: str) -> set[str]:
    return {
        importado
        for interno in grafo.find_descendants(pacote) | {pacote}
        for importado in grafo.find_modules_directly_imported_by(interno)
    }


def test_marca_importa_apenas_api_publica_de_permissoes_e_auditoria(grafo: grimp.ImportGraph) -> None:
    importados = {i for i in _importados_por(grafo, "marca") if i.split(".")[0] in _DE_BAIXO}
    assert importados == {"permissoes.public", "auditoria.public"}


@pytest.mark.parametrize("modulo", _NAO_IMPORTADOS)
def test_marca_nao_importa_modulos_fora_do_context_map(grafo: grimp.ImportGraph, modulo: str) -> None:
    importados = {i for i in _importados_por(grafo, "marca") if i.split(".")[0] == modulo}
    assert importados == set()


def test_dominio_de_marca_nao_importa_framework_ou_pillow(grafo: grimp.ImportGraph) -> None:
    dominio = "marca.domain"
    modulos = grafo.find_descendants(dominio) | {dominio}
    assert len(modulos) >= 3
    for interno in modulos:
        importados = grafo.find_modules_directly_imported_by(interno)
        assert not any(importado.split(".")[0] in _FRAMEWORKS for importado in importados), interno
