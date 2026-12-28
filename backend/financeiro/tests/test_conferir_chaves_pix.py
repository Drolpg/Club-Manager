"""O comando acha a chave Pix com algarismos incomuns, gravada antes da recusa, sem mostrá-la (RN-031)."""

from io import StringIO

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError

from financeiro.models import ChavePix

pytestmark = pytest.mark.django_db

CPF = "52998224725"
# O mesmo CPF, em algarismos de largura cheia: a validação antiga aceitava.
CPF_INCOMUM = "".join(chr(0xFF10 + int(c)) for c in CPF)


def _gravar(tipo: str, chave: str, *, ativa: bool = True) -> ChavePix:
    return ChavePix.objects.create(
        tipo=tipo, chave=chave, nome_recebedor="Clube Exemplo", cidade="Campinas", ativa=ativa
    )


def _conferir() -> str:
    saida = StringIO()
    call_command("conferir_chaves_pix", stdout=saida)
    return saida.getvalue()


def test_as_chaves_comuns_passam() -> None:
    _gravar("CPF", CPF)
    _gravar("TELEFONE", "+5511999887766")
    _gravar("EMAIL", "caixa@clube.example")
    _gravar("CNPJ", "11222333000181")
    _gravar("ALEATORIA", "12345678-1234-4234-8234-123456789012")

    assert _conferir() == "Chaves Pix conferidas: 5. Nenhuma ativa fora do padrão.\n"


def test_a_ativa_com_algarismo_incomum_reprova_so_com_o_identificador() -> None:
    _gravar("EMAIL", "caixa@clube.example")
    ruim = _gravar("CPF", CPF_INCOMUM)
    antes = list(ChavePix.objects.order_by("id").values())
    saida = StringIO()

    with pytest.raises(CommandError, match="Chaves Pix fora do padrão: 1 de 2") as recusa:
        call_command("conferir_chaves_pix", stdout=saida)

    assert saida.getvalue() == f"{ruim.id} (ativa)\n"
    assert CPF_INCOMUM not in saida.getvalue() + str(recusa.value)
    assert list(ChavePix.objects.order_by("id").values()) == antes


def test_a_desativada_aparece_e_nao_reprova() -> None:
    ruim = _gravar("CPF", CPF_INCOMUM, ativa=False)

    assert _conferir() == f"{ruim.id} (desativada)\nChaves Pix conferidas: 1. Nenhuma ativa fora do padrão.\n"
