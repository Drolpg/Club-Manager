"""O erro num item ou passo da rotina diária não impede os outros (RNF-10); o log não leva dado pessoal."""

from collections.abc import Callable
from datetime import date, timedelta
from typing import Any
from unittest import mock

import pytest
from django.db.models import QuerySet

from financeiro.domain.competencia import Periodicidade, RecorrenciaParaGeracao, competencias_a_gerar
from financeiro.models import Cobranca, Suspensao
from financeiro.services import avisos, recorrencias, rotina_diaria
from financeiro.tests.apoio_lancamentos import Livro, local, no_instante
from financeiro.tests.test_rotina_repetida_no_dia import AVISOS, HOJE, NADA, UMA_VEZ_CADA, Mundo
from kernel.dinheiro import Dinheiro
from kernel.errors import BusinessError
from kernel.logging import JsonFormatter

pytestmark = pytest.mark.django_db

SEGREDO = "Fulano de Tal, fulano@exemplo.com"


def _falhas(caplog: pytest.LogCaptureFixture) -> list[str]:
    """As linhas de erro como a produção as escreve."""
    return [JsonFormatter().format(r) for r in caplog.records if r.name == rotina_diaria.logger.name]


@pytest.mark.parametrize(
    ("passo", "aviso", "contador"),
    [
        ("recorrencias", avisos.cobranca_criada, "recorrencias_geradas"),
        ("lembretes_3_dias", avisos.lembrete_3_dias, "lembretes_3_dias"),
        ("lembretes_vencimento", avisos.lembrete_vencimento, "lembretes_vencimento"),
        ("convocacoes", avisos.devedor_convocado, "convocadas"),
    ],
)
def test_o_passo_que_falha_nao_impede_os_outros_e_sai_na_passada_seguinte(
    passo: str, aviso: Callable[..., None], contador: str, caplog: pytest.LogCaptureFixture
) -> None:
    mundo = Mundo()

    with mock.patch.object(avisos, aviso.__name__, side_effect=RuntimeError(SEGREDO)):
        primeira = rotina_diaria.executar(HOJE)

    assert primeira == {**UMA_VEZ_CADA, contador: 0, "erros": 1}
    [falha] = _falhas(caplog)
    assert f"passo={passo} " in falha
    assert "erro=RuntimeError" in falha
    assert "onde=rotina_diaria.py:" in falha
    assert "item_id=None" not in falha
    assert SEGREDO not in caplog.text

    assert rotina_diaria.executar(HOJE) == {**NADA, contador: 1}
    assert mundo.avisos() == AVISOS


def test_o_erro_numa_cobranca_nao_impede_a_outra_do_mesmo_passo(caplog: pytest.LogCaptureFixture) -> None:
    Mundo()
    ruim = Cobranca.objects.get(vencimento=HOJE - timedelta(days=1))
    original = avisos.cobranca_atrasada

    def falhar_numa(cobranca: Cobranca) -> None:
        if cobranca.id == ruim.id:
            raise RuntimeError(SEGREDO)
        original(cobranca)

    with mock.patch.object(avisos, "cobranca_atrasada", side_effect=falhar_numa):
        resultado = rotina_diaria.executar(HOJE)

    assert (resultado["atrasadas"], resultado["erros"]) == (1, 1)
    [falha] = _falhas(caplog)
    assert f"item_id={ruim.id}" in falha
    ruim.refresh_from_db()
    assert ruim.situacao == "ABERTA"


def test_a_consulta_de_um_passo_que_falha_nao_impede_os_outros(caplog: pytest.LogCaptureFixture) -> None:
    Mundo()
    original = QuerySet.values_list

    def falhar_nas_suspensoes(self: QuerySet[Any], *args: Any, **kwargs: Any) -> Any:
        if self.model is Suspensao:
            raise RuntimeError(SEGREDO)
        return original(self, *args, **kwargs)

    with mock.patch.object(QuerySet, "values_list", falhar_nas_suspensoes):
        resultado = rotina_diaria.executar(HOJE)

    assert resultado == {**UMA_VEZ_CADA, "erros": 1}
    [falha] = _falhas(caplog)
    assert "passo=suspensoes item_id=None" in falha


@pytest.mark.parametrize("periodicidade", list(Periodicidade))
def test_a_recorrencia_que_comeca_no_ano_9999_nao_gera_nem_da_erro(periodicidade: Periodicidade) -> None:
    """Uma gravada antes do limite: a semana de 31/12/9999 termina no ano 10000, que não existe."""
    recorrencia = RecorrenciaParaGeracao(
        id=Livro().pix_id,
        periodicidade=periodicidade,
        dia_vencimento=7,
        mes_vencimento=12 if periodicidade == Periodicidade.ANUAL else None,
        antecedencia_dias=5,
        a_partir_de=date(9999, 12, 31),
    )

    assert competencias_a_gerar(recorrencia, HOJE) == []


def _criar(livro: Livro, a_partir_de: date) -> dict[str, Any]:
    return recorrencias.criar(
        livro.fin.id,
        devedor_id=livro.devedor.id,
        categoria_id=livro.cat_mensalidade.id,
        descricao="Mensalidade",
        valor=Dinheiro("50.00"),
        periodicidade="SEMANAL",
        dia_vencimento=7,
        mes_vencimento=None,
        antecedencia_dias=5,
        limite_de_inadimplencia=30,
        chave_pix_id=livro.pix_id,
        a_partir_de=a_partir_de,
    )


@pytest.mark.parametrize(
    ("agora", "ultimo"),
    [
        (local(2026, 12, 31, 22), date(2031, 12, 31)),
        (local(2028, 2, 29), date(2033, 2, 28)),
    ],
)
def test_a_recorrencia_comeca_em_ate_5_anos(agora: Any, ultimo: date) -> None:
    livro = Livro()

    with no_instante(agora):
        assert _criar(livro, ultimo)["a_partir_de"] == ultimo
        with pytest.raises(BusinessError) as recusa:
            _criar(livro, ultimo + timedelta(days=1))

    assert (recusa.value.code, recusa.value.status) == ("VALIDATION_ERROR", 400)
    assert recusa.value.details == {"a_partir_de": ["Escolha uma data de início em até 5 anos."]}
