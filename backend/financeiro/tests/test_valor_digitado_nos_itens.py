"""Os itens do gasto chegam como texto em algumas rotas: o malformado é recusado no campo dos itens."""

import pytest

from financeiro.domain.saidas import ErroDeRegraSaida, validar_itens_de_gasto

MALFORMADOS = ["1.50.00", "15.00,5", "0.500", "1.5000", "1e3", "1_500", "1,2,3", "1,500.00", ".500", ""]


@pytest.mark.parametrize("digitado", MALFORMADOS)
def test_item_do_gasto_recusa_o_texto_malformado(digitado: str) -> None:
    with pytest.raises(ErroDeRegraSaida) as recusa:
        validar_itens_de_gasto([{"descricao": "Bola", "valor": digitado}])
    assert recusa.value.campo == "itens"
