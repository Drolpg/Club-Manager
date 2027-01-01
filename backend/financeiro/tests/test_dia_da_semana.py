"""O dia do vencimento da recorrência semanal: 1 é segunda-feira e 7 é domingo (RF-050). Sem banco."""

import pytest

from financeiro.domain.competencia import Periodicidade, data_vencimento_da_competencia
from financeiro.services.recorrencias import _validar_agenda
from kernel.errors import BusinessError


def test_a_contagem_comeca_na_segunda_e_termina_no_domingo() -> None:
    # `weekday()` conta a segunda-feira como 0.
    dias = [
        data_vencimento_da_competencia(Periodicidade.SEMANAL, "2026-W46", dia_vencimento=dia)
        for dia in range(1, 8)
    ]
    assert [dia.weekday() for dia in dias] == [0, 1, 2, 3, 4, 5, 6]


@pytest.mark.parametrize("dia", [0, 8])
def test_fora_da_contagem_a_mensagem_diz_que_dia_e_cada_ponta(dia: int) -> None:
    with pytest.raises(BusinessError) as recusa:
        _validar_agenda(Periodicidade.SEMANAL, dia, None)
    assert recusa.value.details == {
        "dia_vencimento": ["Na recorrência semanal, informe um dia de 1 (segunda-feira) a 7 (domingo)."]
    }
