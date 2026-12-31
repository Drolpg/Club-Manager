"""Toda rota `POST` está classificada: protegida da repetição pela chave, ou não, e por quê (ADR-030).

Uma rota nova falha aqui até entrar numa das listas. Se a repetição dela cria, desfaz ou grava outra versão,
ela recebe `@idempotente` e entra em `PROTEGIDAS`; senão, entra em `SEM_CHAVE`, no motivo que a dispensa.
"""

import json
import re
from collections import Counter
from typing import Any

import pytest
from django.urls import URLPattern, URLResolver, get_resolver
from drf_spectacular.generators import SchemaGenerator
from drf_spectacular.renderers import OpenApiJsonRenderer

V1 = "api/v1/"

PROTEGIDAS = {
    "acesso/convites/",
    "aplicativo/versoes/",
    "aprovacoes/solicitacoes/",
    "comunicacao/comentarios/{id}/editar/",
    "comunicacao/comunicados/",
    "comunicacao/comunicados/{id}/comentarios/",
    "comunicacao/comunicados/{id}/editar/",
    "comunicacao/comunicados/{id}/reacao/",
    "comunicacao/documentos/",
    "comunicacao/documentos/atas/",
    "comunicacao/documentos/{id}/versoes/",
    "eventos/",
    "eventos/{id}/editar/",
    "financeiro/chaves-pix/",
    "financeiro/cobrancas/",
    "financeiro/cobrancas/lote/",
    "financeiro/cotacoes/",
    "financeiro/entradas/",
    "financeiro/gastos/",
    "financeiro/recorrencias/",
    "financeiro/saidas/{id}/complementos/",
    "financeiro/saidas/{id}/devolucoes/",
    "financeiro/suspensoes/",
    "marca/ativos/",
    "marca/estilos/",
    "relatorios/pedidos/",
    "relatorios/pedidos/{id}/repetir/",
}


def _rotas(base: str, *comandos: str) -> set[str]:
    return {f"{base}{comando}/" for comando in comandos}


A_SITUACAO_RECUSA_A_SEGUNDA = (
    _rotas(
        "aprovacoes/solicitacoes/{id}/",
        *("aprovar", "contestar", "recusar", "retirar", "reenviar", "reabrir", "editar", "cancelar"),
    )
    | _rotas("aprovacoes/motivos/{id}/", "desativar", "reativar")
    | _rotas("aplicativo/versoes/{id}/", "retirar")
    | _rotas("acesso/convites/{id}/", "regenerar", "revogar")
    | _rotas("acesso/usuarios/{id}/", "desativar", "reativar", "tornar-admin", "remover-admin", "anonimizar")
    | _rotas("acesso/usuarios/{id}/", "excluir-cadastro")
    | _rotas(
        "financeiro/cobrancas/{id}/",
        *("cancelar", "isentar", "validar-pagamento", "rejeitar-pagamento", "questionamento/decidir"),
        *("perdoar", "renegociar", "manter-divida", "estornar"),
    )
    | _rotas("financeiro/entradas/{id}/", "validar", "rejeitar", "estornar")
    | _rotas("financeiro/saidas/{id}/", "devolver-prestacao", "liquidar", "estornar")
    | _rotas("financeiro/recorrencias/{id}/", "desativar")
    | _rotas("financeiro/suspensoes/{id}/", "encerrar")
    | _rotas("comunicacao/comunicados/{id}/", "despublicar", "republicar")
    | _rotas("comunicacao/comentarios/{id}/", "ocultar", "reexibir")
    | _rotas("comunicacao/documentos/{id}/", "arquivar", "desarquivar")
    | _rotas("eventos/{id}/", "reabrir", "realizar", "cancelar")
    | _rotas("permissoes/concessoes/{id}/", "revogar")
)

SO_CABE_UM = (
    _rotas("financeiro/cobrancas/{id}/", "pagamentos", "questionar", "justificar-divida")
    | _rotas("financeiro/saidas/{id}/", "envios", "prestacoes")
    | _rotas("eventos/{id}/", "orcamento")
)

O_NOME_E_UNICO = {
    "aprovacoes/motivos/",
    "comunicacao/categorias/",
    "eventos/categorias/",
    "financeiro/categorias/",
    "permissoes/cargos/",
    "permissoes/setores/",
}

REPETIR_DEIXA_O_MESMO_ESTADO = (
    {"acesso/telefone/", "marca/restaurar/", "permissoes/concessoes/"}
    | _rotas("acesso/sessoes-do-aplicativo/", "encerrar-todas", "{id}/encerrar")
    | _rotas("acesso/usuarios/{id}/sessoes-do-aplicativo/", "encerrar-todas", "{id}/encerrar")
    | _rotas("acesso/usuarios/{id}/", "nome", "trocar-email", "reenviar-verificacao")
    | _rotas("notificacoes/", "{id}/ler", "ler-todas", "aparelhos")
    | _rotas("permissoes/usuarios/{id}/", "acesso-total")
    | _rotas("eventos/{id}/", "presenca")
    | _rotas("comunicacao/comunicados/{id}/", "fixar", "desafixar", "reacao/retirar")
    | _rotas("aprovacoes/motivos/{id}/", "editar")
    | _rotas("eventos/categorias/{id}/", "editar", "desativar", "reativar")
    | _rotas("comunicacao/categorias/{id}/", "editar", "desativar", "reativar")
    | _rotas("financeiro/categorias/{id}/", "renomear", "desativar", "reativar")
    | _rotas("permissoes/cargos/{id}/", "renomear", "desativar", "reativar")
    | _rotas("permissoes/setores/{id}/", "renomear", "desativar", "reativar")
    | _rotas("financeiro/chaves-pix/{id}/", "editar", "marcar-padrao", "desativar", "reativar")
    | _rotas("financeiro/recorrencias/{id}/", "editar")
    | _rotas("marca/estilos/{id}/", "editar", "desativar", "reativar")
)

_ABERTAS_DO_SITE_E_DO_APP = (
    "sessao",
    "sessao/google",
    "convites/consultar",
    "cadastros",
    "cadastros/google",
    "verificacoes",
    "verificacoes/reenviar",
    "senhas/recuperar",
    "senhas/redefinir",
)
# Não há pessoa autenticada a quem ligar a chave.
ABERTAS = (
    _rotas("acesso/", *_ABERTAS_DO_SITE_E_DO_APP)
    | _rotas("acesso/app/", *_ABERTAS_DO_SITE_E_DO_APP)
    | _rotas("acesso/trocas-de-email/", "consultar", "confirmar")
)

SEM_CHAVE = {
    "a situação recusa a segunda": A_SITUACAO_RECUSA_A_SEGUNDA,
    "só cabe um": SO_CABE_UM,
    "o nome é único": O_NOME_E_UNICO,
    "repetir deixa o mesmo estado": REPETIR_DEIXA_O_MESMO_ESTADO,
    "aberta, sem pessoa autenticada": ABERTAS,
}


def _posts_da_api() -> dict[str, Any]:
    """Cada rota `POST`, sem `api/v1/` e com `{id}` no lugar dos parâmetros, e o método que a atende."""
    achadas: dict[str, Any] = {}

    def andar(padroes: list[URLPattern | URLResolver], prefixo: str) -> None:
        for padrao in padroes:
            rota = prefixo + str(padrao.pattern)
            if isinstance(padrao, URLResolver):
                andar(padrao.url_patterns, rota)
                continue
            view = getattr(padrao.callback, "view_class", None) or getattr(padrao.callback, "cls", None)
            metodo = getattr(view, "post", None)
            assert view is not None, f"rota sem classe de view: {rota}"
            if metodo is not None:
                achadas[re.sub(r"<[^>]+>", "{id}", rota).removeprefix(V1)] = metodo

    andar(get_resolver().url_patterns, "")
    return achadas


@pytest.fixture(scope="module")
def posts() -> dict[str, Any]:
    return _posts_da_api()


def test_toda_rota_post_esta_classificada_uma_unica_vez(posts: dict[str, Any]) -> None:
    listas = [PROTEGIDAS, *SEM_CHAVE.values()]
    vezes = Counter(rota for lista in listas for rota in lista)

    assert {rota for rota, quantas in vezes.items() if quantas > 1} == set()
    assert set(posts) - set(vezes) == set(), "classifique a rota nova: protegida, ou não e por quê"
    assert set(vezes) - set(posts) == set(), "a rota não existe mais"


def test_as_protegidas_sao_as_que_tem_o_decorador(posts: dict[str, Any]) -> None:
    decoradas = {rota for rota, metodo in posts.items() if getattr(metodo, "confere_a_chave", False)}

    assert decoradas == PROTEGIDAS


def test_o_contrato_declara_o_cabecalho_so_nas_protegidas() -> None:
    # O gerador do drf-spectacular não tem tipo.
    esquema = SchemaGenerator().get_schema(request=None, public=True)  # type: ignore[no-untyped-call]
    contrato = json.loads(OpenApiJsonRenderer().render(esquema, renderer_context={}))
    declaradas = {}
    for caminho, item in contrato["paths"].items():
        for metodo, operacao in item.items():
            for parametro in operacao.get("parameters", []):
                if parametro["name"] == "Idempotency-Key":
                    rota = re.sub(r"\{[^}]+\}", "{id}", caminho).removeprefix(f"/{V1}")
                    declaradas[(metodo, rota)] = (parametro, operacao)

    assert set(declaradas) == {("post", rota) for rota in PROTEGIDAS}
    for parametro, operacao in declaradas.values():
        assert parametro["in"] == "header"
        assert parametro["schema"] == {"type": "string", "format": "uuid"}
        assert not parametro.get("required", False)
        assert {"400", "409"} <= set(operacao["responses"])
