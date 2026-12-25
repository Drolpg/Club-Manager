"""Na chave Pix, só valem os algarismos de 0 a 9 (RN-031).

O parecido (de largura cheia, arábico, sobrescrito) é recusado, e não convertido nem descartado: a chave
decide para onde vai o dinheiro, e quem cadastra confere o que digitou.
"""

from typing import Any

import pytest
from rest_framework.test import APIClient

from auditoria import public as auditoria
from financeiro.domain.pix import normalizar_e_validar_chave
from financeiro.models import ChavePix
from financeiro.tests.conftest import BASE_FIN

CHAVES = f"{BASE_FIN}chaves-pix/"
MENSAGEM = "Use só os algarismos de 0 a 9 na chave Pix."
COMUNS = {
    "CPF": "52998224725",
    "CNPJ": "11222333000181",
    "TELEFONE": "+5511999887766",
    "EMAIL": "caixa2@clube.example",
    "ALEATORIA": "12345678-1234-4234-8234-123456789012",
}
# O zero de cada escrita.
ZEROS = {"largura_cheia": 0xFF10, "arabico": 0x0660, "devanagari": 0x0966, "negrito_matematico": 0x1D7CE}


def _na_escrita(texto: str, zero: int) -> str:
    return "".join(chr(zero + int(c)) if c in "0123456789" else c for c in texto)


def _dados(tipo: str, chave: str) -> dict[str, Any]:
    return {
        "tipo": tipo,
        "chave": chave,
        "nome_recebedor": "Clube Exemplo",
        "cidade": "Campinas",
        "padrao": False,
    }


@pytest.mark.parametrize("zero", ZEROS.values(), ids=ZEROS.keys())
@pytest.mark.parametrize("tipo", COMUNS)
def test_algarismo_incomum_e_recusado_em_todos_os_tipos(tipo: str, zero: int) -> None:
    with pytest.raises(ValueError, match=MENSAGEM):
        normalizar_e_validar_chave(tipo, _na_escrita(COMUNS[tipo], zero))


@pytest.mark.parametrize(
    ("tipo", "chave"),
    [
        ("CPF", "5299822472\uff15"),
        ("CPF", "52998224725\u00b2"),
        ("CNPJ", "11.222.333/0001-81\u2460"),
        ("TELEFONE", "(11) 99988-7766\u00b9"),
        ("TELEFONE", "(11) 99988-776\u0666"),
    ],
)
def test_um_so_algarismo_incomum_e_recusado_e_nao_descartado(tipo: str, chave: str) -> None:
    with pytest.raises(ValueError, match=MENSAGEM):
        normalizar_e_validar_chave(tipo, chave)


@pytest.mark.parametrize("tipo", COMUNS)
def test_os_algarismos_comuns_continuam_valendo(tipo: str) -> None:
    assert normalizar_e_validar_chave(tipo, COMUNS[tipo]) == COMUNS[tipo]


@pytest.mark.django_db
def test_cadastrar_e_editar_recusam_sem_gravar_nem_repetir_a_chave(client_admin: APIClient) -> None:
    criada = client_admin.post(CHAVES, _dados("CPF", COMUNS["CPF"]), format="json")
    assert criada.status_code == 201, criada.content
    antes = list(ChavePix.objects.values())
    incomum = _na_escrita(COMUNS["CPF"], ZEROS["largura_cheia"])

    for rota in (CHAVES, f"{CHAVES}{criada.json()['id']}/editar/"):
        resposta = client_admin.post(rota, _dados("CPF", incomum), format="json")
        assert resposta.status_code == 400, resposta.content
        assert resposta.json()["error"]["code"] == "VALIDATION_ERROR"
        assert resposta.json()["error"]["details"] == {"chave": [MENSAGEM]}
        assert incomum not in resposta.content.decode()

    assert list(ChavePix.objects.values()) == antes
    assert len(auditoria.historico_do_item("chave_pix", antes[0]["id"])) == 1
