"""O que entra no lugar dos dados de uma conta anonimizada, e como se acha um nome citado num texto."""

import unicodedata
import uuid

import pytest

from acesso.domain.anonimizacao import cita, marcadores
from acesso.domain.identificacao import nome_de_usuario_valido

ID = uuid.UUID("019a0000-0000-7000-8abc-0123456789ab")


def test_os_marcadores_saem_do_fim_do_id() -> None:
    resultado = marcadores(ID)

    assert resultado.nome == "Diretor removido 456789AB"
    assert resultado.nome_de_usuario == "removido:0123456789ab"
    assert resultado.email == "019a0000000070008abc0123456789ab@anonimizado.invalid"


def test_repetir_da_os_mesmos_marcadores() -> None:
    assert marcadores(ID) == marcadores(uuid.UUID(str(ID)))


def test_o_nome_de_usuario_do_marcador_cabe_no_campo_e_ninguem_consegue_cadastrar() -> None:
    marcador = marcadores(ID).nome_de_usuario

    assert len(marcador) <= 30
    assert not nome_de_usuario_valido(marcador)


@pytest.mark.parametrize(
    "texto",
    ["Ana pagou.", "Pagamento de ana", "(ANA)", "Ana", "Cobrança de Ana, vencida", "2Ana3", "semana da Ana"],
)
def test_acha_o_nome_inteiro_sem_diferenciar_maiusculas(texto: str) -> None:
    assert cita(texto, "Ana")


@pytest.mark.parametrize("texto", ["Vence nesta semana", "Anabela pagou", "Joana", "Anaé pagou", ""])
def test_nao_acha_o_nome_dentro_de_outra_palavra(texto: str) -> None:
    assert not cita(texto, "Ana")


def test_acha_nome_composto_com_acento_e_com_sinais() -> None:
    assert cita("Aviso a JOSÉ D'ÁVILA (Zé) hoje", "José d'Ávila (Zé)")
    assert not cita("Aviso a José", "José d'Ávila (Zé)")


def test_acha_o_nome_com_o_acento_junto_ou_separado_da_letra() -> None:
    junto = "Beatriz Nóbrega"
    separado = unicodedata.normalize("NFD", junto)

    assert cita(f"Aviso a {separado}.", junto)
    assert cita(f"Aviso a {junto}.", separado)
    assert not cita(unicodedata.normalize("NFD", "Joã pagou"), "Joa")


@pytest.mark.parametrize("nome", ["", "  "])
def test_nome_vazio_nao_e_citado(nome: str) -> None:
    assert not cita("Qualquer texto  aqui", nome)
