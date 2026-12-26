"""A competência que venceu sem ser gerada fica no log e na contagem da rotina (RF-050, RNF-10).

A cobrança não é gerada já vencida: quem opera o financeiro cria uma avulsa.
"""

import logging
import uuid
from datetime import date

import pytest

from financeiro.models import Cobranca
from financeiro.services import recorrencias, rotina_diaria, suspensoes
from financeiro.tests.apoio_lancamentos import Livro, local, no_instante
from kernel.dinheiro import Dinheiro
from kernel.logging import JsonFormatter

pytestmark = pytest.mark.django_db

VENCIMENTO = date(2026, 3, 10)


def _recorrencia(livro: Livro, *, criada_em: date = VENCIMENTO, hora: int = 15) -> uuid.UUID:
    """Mensal, no dia 10 e sem antecedência: criada à tarde no dia 10, nenhuma passada a alcança em dia."""
    with no_instante(local(criada_em.year, criada_em.month, criada_em.day, hora)):
        dados = recorrencias.criar(
            livro.fin.id,
            devedor_id=livro.devedor.id,
            categoria_id=livro.cat_mensalidade.id,
            descricao="Mensalidade",
            valor=Dinheiro("50.00"),
            periodicidade="MENSAL",
            dia_vencimento=10,
            mes_vencimento=None,
            antecedencia_dias=0,
            limite_de_inadimplencia=30,
            chave_pix_id=livro.pix_id,
            a_partir_de=date(2026, 1, 1),
        )
    return uuid.UUID(str(dados["id"]))


def _perdidas(dia: date) -> int:
    with no_instante(local(dia.year, dia.month, dia.day, 6)):
        return rotina_diaria.executar(dia)["competencias_perdidas"]


def test_a_competencia_que_venceu_sem_cobranca_e_registrada_sem_ser_gerada(
    caplog: pytest.LogCaptureFixture,
) -> None:
    livro = Livro()
    recorrencia_id = _recorrencia(livro)

    with caplog.at_level(logging.WARNING, logger="financeiro"):
        assert _perdidas(date(2026, 3, 11)) == 1

    [linha] = [JsonFormatter().format(r) for r in caplog.records if "competencia_perdida" in r.getMessage()]
    assert f"recorrencia_id={recorrencia_id} competencia=2026-03 vencimento=2026-03-10" in linha
    assert livro.devedor.nome not in linha
    assert not Cobranca.objects.exists()


@pytest.mark.parametrize(
    ("dia", "perdidas"),
    [(date(2026, 3, 10), 0), (date(2026, 4, 9), 1), (date(2026, 4, 10), 1), (date(2026, 4, 11), 0)],
)
def test_a_perdida_e_contada_por_31_dias_depois_do_vencimento(dia: date, perdidas: int) -> None:
    _recorrencia(Livro())
    if dia > VENCIMENTO:
        # No dia 10 de abril, a de abril é gerada em dia.
        _perdidas(date(2026, 4, 10))

    assert _perdidas(dia) == perdidas


def test_a_que_venceu_antes_de_a_recorrencia_existir_nao_e_perdida() -> None:
    _recorrencia(Livro(), criada_em=date(2026, 3, 11))

    assert _perdidas(date(2026, 3, 12)) == 0


def test_a_gerada_em_dia_nao_e_perdida_nem_depois_de_cancelada() -> None:
    _recorrencia(Livro(), criada_em=date(2026, 3, 1))
    assert _perdidas(VENCIMENTO) == 0
    Cobranca.objects.update(situacao="CANCELADA")

    assert _perdidas(date(2026, 3, 11)) == 0


@pytest.mark.parametrize("encerrada", [False, True])
def test_a_que_venceu_durante_uma_suspensao_nao_e_perdida(encerrada: bool) -> None:
    livro = Livro()
    _recorrencia(livro, criada_em=date(2026, 3, 1))
    with no_instante(local(2026, 3, 2)):
        dados = suspensoes.criar(
            livro.admin.id,
            diretor_id=livro.devedor.id,
            recorrencia_id=None,
            inicio=date(2026, 3, 2),
            fim=None,
            justificativa="Licença",
        )
    assert _perdidas(VENCIMENTO) == 0
    if encerrada:
        with no_instante(local(2026, 3, 12)):
            suspensoes.encerrar(livro.admin.id, uuid.UUID(str(dados["id"])))

    assert _perdidas(date(2026, 3, 13)) == 0


def test_a_que_venceu_depois_do_fim_antecipado_da_suspensao_e_perdida() -> None:
    livro = Livro()
    _recorrencia(livro, criada_em=date(2026, 3, 1))
    with no_instante(local(2026, 3, 2)):
        dados = suspensoes.criar(
            livro.admin.id,
            diretor_id=livro.devedor.id,
            recorrencia_id=None,
            inicio=date(2026, 3, 2),
            fim=date(2026, 3, 31),
            justificativa="Licença",
        )
    with no_instante(local(2026, 3, 5)):
        suspensoes.encerrar(livro.admin.id, uuid.UUID(str(dados["id"])))

    assert _perdidas(date(2026, 3, 11)) == 1
