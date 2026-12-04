"""Plugin do pytest: confere cada resposta da API nos testes contra o contrato OpenAPI (Q5-A; CA-13).

Cada resposta produzida pelo cliente de teste (o `APIClient` do DRF passa pelo cliente do Django) é conferida
logo depois de sair, sem mudar o que o teste recebe: a situação HTTP precisa estar declarada na operação, o
corpo JSON precisa bater com o esquema declarado, e o corpo que não é JSON precisa ter um tipo de conteúdo
declarado. Caminho ou método fora do contrato (rota de teste, rota inexistente, método não permitido) não é
conferido. A diferença é corrigida na descrição da rota, nunca no comportamento.

O contrato é gerado em memória, uma vez por sessão de testes; o `contrato-check` do `verify` garante que ele
é igual ao arquivo versionado. Para usar sem o registro: `uv run pytest -p tests.conferencia_do_contrato`.
"""

import json
import re
from collections.abc import Callable
from typing import Any

import pytest
from django.http import HttpResponseBase
from django.test.client import Client
from jsonschema import Draft202012Validator
from jsonschema.exceptions import best_match

_METODOS = ("get", "post", "put", "patch", "delete")
_PARAMETRO = re.compile(r"\{[^/}]+\}")


class Contrato:
    """O contrato em memória, com as operações casadas por método e caminho."""

    def __init__(self, documento: dict[str, Any]) -> None:
        self._componentes = documento.get("components", {})
        rotas = []
        for modelo, item in documento.get("paths", {}).items():
            padrao = re.compile(
                "^" + _PARAMETRO.sub("[^/]+", re.escape(modelo).replace(r"\{", "{").replace(r"\}", "}")) + "$"
            )
            parametros = len(_PARAMETRO.findall(modelo))
            for metodo in _METODOS:
                if metodo in item:
                    rotas.append((parametros, metodo, padrao, modelo, item[metodo]))
        # Caminho fixo vence caminho com parâmetro (`/itens/novos/` antes de `/itens/{id}/`).
        rotas.sort(key=lambda rota: rota[0])
        self._rotas = rotas
        self._validadores: dict[tuple[str, str, str], Draft202012Validator] = {}

    def _operacao(self, metodo: str, caminho: str) -> tuple[str, dict[str, Any]] | None:
        for _, metodo_da_rota, padrao, modelo, operacao in self._rotas:
            if metodo_da_rota == metodo and padrao.match(caminho):
                return modelo, operacao
        return None

    def _validador(self, chave: tuple[str, str, str], esquema: dict[str, Any]) -> Draft202012Validator:
        if chave not in self._validadores:
            # Os `$ref` internos (`#/components/schemas/...`) resolvem na raiz do próprio esquema.
            self._validadores[chave] = Draft202012Validator({"components": self._componentes, **esquema})
        return self._validadores[chave]

    def conferir(
        self, metodo: str, caminho: str, situacao: int, tipo_de_conteudo: str, corpo: bytes | None
    ) -> str | None:
        """A diferença entre a resposta e o contrato, ou `None` se ela bate (ou está fora do contrato)."""
        metodo = metodo.lower()
        achada = self._operacao(metodo, caminho)
        if achada is None:
            return None
        modelo, operacao = achada
        rotulo = f"{metodo.upper()} {caminho}"
        respostas = operacao.get("responses", {})
        codigo = str(situacao)
        resposta = respostas.get(codigo, respostas.get("default"))
        if resposta is None:
            return f"{rotulo} respondeu {codigo}, que o contrato não declara"
        conteudos: dict[str, Any] = resposta.get("content") or {}
        tipo = tipo_de_conteudo.split(";", 1)[0].strip().lower()
        if not conteudos:
            if corpo:
                return f"{rotulo} respondeu {codigo} com um corpo que o contrato não declara"
            return None
        if tipo not in conteudos:
            declarados = sorted(conteudos)
            return (
                f"{rotulo} respondeu {codigo} em {tipo or 'nenhum tipo'}, e o contrato declara {declarados}"
            )
        if tipo != "application/json" or corpo is None:
            return None
        esquema = conteudos[tipo].get("schema")
        if esquema is None:
            return None
        erro = best_match(self._validador((metodo, modelo, codigo), esquema).iter_errors(json.loads(corpo)))
        if erro is None:
            return None
        onde = "/".join(str(parte) for parte in erro.absolute_path) or "(raiz)"
        return f"{rotulo} respondeu {codigo} fora do contrato em {onde}: {erro.message}"


def conferir_resposta(contrato: Contrato, resposta: HttpResponseBase) -> str | None:
    pedido = getattr(resposta, "request", None) or {}
    corpo = None if resposta.streaming else resposta.content  # type: ignore[attr-defined]
    return contrato.conferir(
        str(pedido.get("REQUEST_METHOD", "GET")),
        str(pedido.get("PATH_INFO", "")),
        resposta.status_code,
        resposta.get("Content-Type", ""),
        corpo,
    )


@pytest.fixture(scope="session")
def _contrato_da_api() -> Contrato:
    from drf_spectacular.generators import SchemaGenerator
    from drf_spectacular.renderers import OpenApiJsonRenderer

    # O gerador do drf-spectacular não tem tipo.
    esquema = SchemaGenerator().get_schema(request=None, public=True)  # type: ignore[no-untyped-call]
    return Contrato(json.loads(OpenApiJsonRenderer().render(esquema, renderer_context={})))


@pytest.fixture(autouse=True)
def _conferir_respostas_contra_o_contrato(
    request: pytest.FixtureRequest, monkeypatch: pytest.MonkeyPatch
) -> None:
    original: Callable[..., HttpResponseBase] = Client.request
    contrato: list[Contrato] = []

    def pedir_e_conferir(self: Client, **pedido: Any) -> HttpResponseBase:
        resposta = original(self, **pedido)
        if not contrato:
            # Só gera o contrato (uma vez por sessão) quando um teste usa o cliente.
            contrato.append(request.getfixturevalue("_contrato_da_api"))
        erro = conferir_resposta(contrato[0], resposta)
        if erro:
            # `Failed` não é `Exception`: um `pytest.raises(Exception)` do teste não a engole.
            pytest.fail(erro, pytrace=False)
        return resposta

    monkeypatch.setattr(Client, "request", pedir_e_conferir)
