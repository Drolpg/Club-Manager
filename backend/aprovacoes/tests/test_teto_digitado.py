"""O teto sugerido chega como texto: até duas casas escritas, como nos demais campos de dinheiro."""

from typing import Any

import pytest

from aprovacoes.models import MotivoDeDecisao
from aprovacoes.tests.conftest import APROVAR_TESTE, SOLICITACOES, TipoDeTeste, com_cargo, enviada
from tests import apoio
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db


def _contestar(solicitante: Usuario, teto: str) -> Any:
    aprovador = com_cargo("decisor_do_teto", APROVAR_TESTE)
    solicitacao = enviada(solicitante)
    motivo = MotivoDeDecisao.objects.get(texto="Valor acima do necessário")
    corpo = {
        "versao": 1,
        "motivo_id": str(motivo.id),
        "mensagem": "Reduza.",
        "texto": "",
        "teto_sugerido": teto,
    }
    return apoio.cliente_de(aprovador).post(
        f"{SOLICITACOES}{solicitacao.id}/contestar/", corpo, format="json"
    )


@pytest.mark.parametrize("teto", ["1.50.00", "15.00,5", "0.500", "1.5000", "1e3", "1_500"])
def test_recusa_o_teto_malformado(tipo_de_teste: TipoDeTeste, diretor_com_cargo: Usuario, teto: str) -> None:
    resposta = _contestar(diretor_com_cargo, teto)

    assert resposta.status_code == 400, resposta.content
    assert list(resposta.json()["error"]["details"]) == ["teto_sugerido"]


def test_aceita_o_teto_com_ate_duas_casas(tipo_de_teste: TipoDeTeste, diretor_com_cargo: Usuario) -> None:
    resposta = _contestar(diretor_com_cargo, "90.5")

    assert resposta.status_code == 200, resposta.content
