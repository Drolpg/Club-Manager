"""O texto do push é declarado junto com o tipo de notificação, por quem registra o tipo (ADR-024)."""

from collections.abc import Iterator

import pytest

from notificacoes import public, tipos
from notificacoes.tipos import TextoDoPush

CODIGO = "teste.registro_com_push"
TEXTO = TextoDoPush("Aviso de teste", "Um aviso de teste chegou.")


@pytest.fixture(autouse=True)
def _limpar() -> Iterator[None]:
    tipos.remover_para_testes(CODIGO)
    yield
    tipos.remover_para_testes(CODIGO)


def test_registrar_com_o_texto_do_push() -> None:
    public.registrar_tipo(
        CODIGO, pede_acao=True, descricao="Com push.", push=public.TextoDoPush(TEXTO.titulo, TEXTO.texto)
    )

    assert tipos.obter(CODIGO).push == TEXTO


def test_registrar_sem_o_texto_continua_valendo_para_os_tipos_dos_testes() -> None:
    tipos.registrar_tipo(CODIGO, pede_acao=False, descricao="Sem push.")

    assert tipos.obter(CODIGO).push is None


@pytest.mark.parametrize(
    "texto",
    [
        TextoDoPush("", "Texto."),
        TextoDoPush("Título", ""),
        TextoDoPush("x" * 41, "Texto."),
        TextoDoPush("Título", "y" * 101),
        TextoDoPush("Olá, {nome}", "Texto."),
        TextoDoPush(" Título", "Texto."),
    ],
)
def test_texto_do_push_fora_da_regra_e_recusado(texto: TextoDoPush) -> None:
    with pytest.raises(ValueError, match="push"):
        tipos.registrar_tipo(CODIGO, pede_acao=False, descricao="x", push=texto)
    assert not tipos.conhecido(CODIGO)


def test_a_mesma_definicao_com_o_mesmo_texto_nao_duplica() -> None:
    tipos.registrar_tipo(CODIGO, pede_acao=False, descricao="Igual", push=TEXTO)
    tipos.registrar_tipo(CODIGO, pede_acao=False, descricao="Igual", push=TEXTO)

    assert [t.codigo for t in tipos.listar()].count(CODIGO) == 1


def test_outro_texto_para_o_mesmo_tipo_e_erro() -> None:
    tipos.registrar_tipo(CODIGO, pede_acao=False, descricao="Igual", push=TEXTO)

    with pytest.raises(ValueError, match="já registrado"):
        tipos.registrar_tipo(
            CODIGO, pede_acao=False, descricao="Igual", push=TextoDoPush("Outro", "Outro texto.")
        )
    assert tipos.obter(CODIGO).push == TEXTO
