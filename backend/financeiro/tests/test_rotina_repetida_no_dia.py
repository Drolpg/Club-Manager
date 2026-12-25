"""A rotina diária roda três vezes de manhã, e nenhum passo dela se repete (RF-053, RNF-10).

A fila fora do ar na primeira passada não pode custar o aviso "vence hoje": no dia seguinte ele já não vale.
O cenário tem um caso para cada passo da rotina, numa data fixa.
"""

from collections import Counter
from collections.abc import Callable
from datetime import UTC, date, datetime, timedelta
from typing import Any
from unittest import mock
from zoneinfo import ZoneInfo

import pytest
from celery.beat import Scheduler
from django.conf import settings
from django.core import mail
from kombu.exceptions import OperationalError

from auditoria import public as auditoria
from config.celery import app
from financeiro import tasks, tipos
from financeiro.domain.autorizacao import PERM_COBRANCAS_CRIAR, PERM_DIVIDAS_DECIDIR
from financeiro.models import CategoriaFinanceira, ChavePix, Cobranca, Convocacao, Saida
from financeiro.services import avisos, rotina_diaria
from financeiro.tests.apoio_concorrencia import cruzar
from financeiro.tests.cenario_de_complemento import Cenario
from financeiro.tests.conftest import (
    BASE_FIN,
    client,
    conceder_permissoes,
    garantir_categoria,
    garantir_chave_pix,
    novo_diretor,
)
from kernel.dinheiro import Dinheiro

pytestmark = pytest.mark.django_db(transaction=True)

HOJE = date(2026, 3, 10)
ROTINA = "financeiro.processar_rotina_diaria"
UMA_VEZ_CADA = {
    "suspensoes_encerradas": 0,
    "recorrencias_geradas": 1,
    "recorrencias_paradas": 0,
    "competencias_perdidas": 0,
    "lembretes_3_dias": 1,
    "lembretes_vencimento": 1,
    "atrasadas": 2,
    "convocadas": 1,
    "prestacoes_lembrete_5_dias": 1,
    "prestacoes_aviso_7_dias": 1,
    "erros": 0,
}
NADA = dict.fromkeys(UMA_VEZ_CADA, 0)
AVISOS = {
    tipos.NOTIF_COBRANCA_CRIADA: 1,
    tipos.NOTIF_LEMBRETE_3_DIAS: 1,
    tipos.NOTIF_VENCIMENTO_HOJE: 1,
    tipos.NOTIF_ATRASADA_DEVEDOR: 2,
    tipos.NOTIF_ATRASADA_FINANCEIRO: 2,
    tipos.NOTIF_DEVEDOR_CONVOCADO: 1,
    tipos.NOTIF_CONVOCACAO_FINANCEIRO: 1,
    tipos.NOTIF_PRESTACAO_LEMBRETE_5_DIAS: 1,
    tipos.NOTIF_PRESTACAO_VENCIDA: 1,
    tipos.NOTIF_PRESTACAO_VENCIDA_FIN: 1,
}
# Os quatro avisos do financeiro vão também aos dois admins do cenário.
EMAILS = sum(AVISOS.values()) + 4 * 2


class Mundo:
    """Uma cobrança que vence hoje, uma em 3 dias, uma de ontem, uma além do limite, uma recorrência na
    janela e uma saída sem prestação de contas há 8 dias.
    """

    def __init__(self) -> None:
        gasto = Cenario()
        admin = novo_diretor("rot_adm")
        admin.admin = True  # O cenário do gasto já criou o admin padrão, e o e-mail dele não se repete.
        admin.save(update_fields=["admin"])
        c_admin = client(admin)
        self.devedor, emissor, decisor = novo_diretor("dev"), novo_diretor("emi"), novo_diretor("dec")
        conceder_permissoes(emissor, PERM_COBRANCAS_CRIAR)
        conceder_permissoes(decisor, PERM_DIVIDAS_DECIDIR)
        self.categoria = CategoriaFinanceira.objects.get(pk=garantir_categoria(c_admin))
        self.chave_pix = ChavePix.objects.get(pk=garantir_chave_pix(c_admin))
        for dias in (0, 3, -1, -40):
            self.cobrar(HOJE + timedelta(days=dias))
        self._recorrencia(client(emissor))
        self.saida_id = gasto.saida.id
        Saida.objects.filter(pk=self.saida_id).update(
            situacao="RECURSO_ENVIADO", primeiro_envio_em=datetime(2026, 3, 2, 15, tzinfo=UTC)
        )
        pessoas = (self.devedor, emissor, decisor, gasto.solicitante, gasto.quem_liquida)
        self.caixas = [client(pessoa) for pessoa in pessoas]
        mail.outbox.clear()

    def cobrar(self, vencimento: date) -> Cobranca:
        return Cobranca.criar(
            devedor_id=self.devedor.id,
            categoria=self.categoria,
            descricao=f"Vence em {vencimento}",
            valor=Dinheiro("50.00"),
            vencimento=vencimento,
            limite_de_inadimplencia=30,
            chave_pix=self.chave_pix,
            hoje=HOJE - timedelta(days=50),
        )

    def _recorrencia(self, c_emissor: Any) -> None:
        corpo = {
            "devedor_id": str(self.devedor.id),
            "categoria_id": str(self.categoria.id),
            "descricao": "Mensalidade",
            "valor": "200.00",
            "periodicidade": "MENSAL",
            "dia_vencimento": 15,
            "mes_vencimento": None,
            "antecedencia_dias": 5,
            "limite_de_inadimplencia": 30,
            "chave_pix_id": str(self.chave_pix.id),
            "a_partir_de": "2026-03-01",
        }
        resposta = c_emissor.post(f"{BASE_FIN}recorrencias/", corpo, format="json")
        assert resposta.status_code == 201, resposta.content

    def avisos(self) -> Counter[str]:
        """Quantos avisos da rotina cada tipo tem, somando as caixas de todos."""
        tipos_recebidos: Counter[str] = Counter()
        for caixa in self.caixas:
            resposta = caixa.get("/api/v1/notificacoes/", {"limite": 50})
            assert resposta.status_code == 200, resposta.content
            tipos_recebidos.update(n["tipo"] for n in resposta.json()["itens"] if n["tipo"] in AVISOS)
        return tipos_recebidos

    def emails(self) -> Counter[tuple[str, str, str]]:
        return Counter((m.to[0], str(m.subject), str(m.body)) for m in mail.outbox)

    def conferir_avisos_e_emails(self) -> None:
        assert self.avisos() == AVISOS
        emails = self.emails()
        assert emails.total() == EMAILS
        assert set(emails.values()) == {1}

    def auditoria(self) -> Counter[str]:
        itens = [("cobranca", pk) for pk in Cobranca.objects.values_list("id", flat=True)]
        return Counter(
            registro.acao
            for item in [*itens, ("saida", self.saida_id)]
            for registro in auditoria.historico_do_item(*item)
        )

    def retrato(self) -> dict[str, Any]:
        """Tudo o que a rotina pode mudar, inclusive a hora da última gravação de cada linha."""
        return {
            "avisos": self.avisos(),
            "auditoria": self.auditoria(),
            "emails": self.emails(),
            "cobrancas": list(Cobranca.objects.order_by("id").values()),
            "convocacoes": list(Convocacao.objects.order_by("cobranca_id").values()),
            "saidas": list(Saida.objects.order_by("id").values()),
        }


def test_a_segunda_e_a_terceira_passada_do_dia_nao_mudam_nada() -> None:
    mundo = Mundo()

    assert rotina_diaria.executar(HOJE) == UMA_VEZ_CADA
    depois_da_primeira = mundo.retrato()
    mundo.conferir_avisos_e_emails()

    for _ in range(2):
        assert rotina_diaria.executar(HOJE) == NADA
        assert mundo.retrato() == depois_da_primeira


def test_a_cobranca_da_recorrencia_cancelada_de_manha_nao_e_gerada_de_novo() -> None:
    Mundo()
    rotina_diaria.executar(HOJE)
    gerada = Cobranca.objects.filter(recorrencia__isnull=False)
    gerada.update(situacao="CANCELADA")

    assert rotina_diaria.executar(HOJE) == NADA
    assert gerada.count() == 1


def test_a_passada_seguinte_so_trata_o_que_apareceu_depois() -> None:
    mundo = Mundo()
    rotina_diaria.executar(HOJE)
    mundo.cobrar(HOJE)

    assert rotina_diaria.executar(HOJE) == {**NADA, "lembretes_vencimento": 1}
    assert mundo.avisos() == {**AVISOS, tipos.NOTIF_VENCIMENTO_HOJE: 2}


@pytest.mark.parametrize(
    "passo",
    [
        avisos.cobranca_criada,
        avisos.lembrete_3_dias,
        avisos.lembrete_vencimento,
        avisos.cobranca_atrasada,
        avisos.devedor_convocado,
        avisos.prestacao_lembrete_5_dias,
        avisos.prestacao_vencida,
    ],
    ids=lambda passo: passo.__name__,
)
def test_duas_passadas_ao_mesmo_tempo_nao_duplicam(passo: Callable[..., None]) -> None:
    """A primeira para no passo, já com o aviso criado e sem confirmar, e a segunda passa por ele."""
    mundo = Mundo()
    contagens: list[dict[str, int]] = []

    def passada() -> None:
        contagens.append(rotina_diaria.executar(HOJE))

    assert cruzar(passada, passada, modulo=avisos, funcao=passo.__name__) == ("sucesso", "sucesso")

    primeira, segunda = contagens
    assert {chave: primeira[chave] + segunda[chave] for chave in primeira} == UMA_VEZ_CADA
    mundo.conferir_avisos_e_emails()
    assert Cobranca.objects.count() == 5
    assert Convocacao.objects.count() == 1
    em_sequencia = {
        "COBRANCA_GERADA_RECORRENCIA": 1,
        "COBRANCA_ATRASADA": 2,
        "COBRANCA_DEVEDOR_CONVOCADO": 1,
        "PRESTACAO_ATRASADA_NOTIFICADA": 1,
    }
    auditadas = mundo.auditoria()
    assert {acao: auditadas[acao] for acao in em_sequencia} == em_sequencia


def _um_dia_do_agendador(fila_fora_as: set[int]) -> list[int]:
    """Passa um dia no agendador, de hora em hora, com a agenda real. Devolve as horas em que ele publicou.

    Nas horas de `fila_fora_as`, a fila recusa; nas outras, a rotina roda na hora.
    """
    relogio = datetime(2026, 3, 9, 23, 0, tzinfo=ZoneInfo(settings.TIME_ZONE))
    horas: list[int] = []

    def publicar(*_args: Any, **_opcoes: Any) -> None:
        horas.append(relogio.hour)
        if relogio.hour in fila_fora_as:
            raise OperationalError("fila fora do ar")
        rotina_diaria.executar(relogio.date())

    with (
        mock.patch.object(app, "now", side_effect=lambda: relogio),
        mock.patch.object(Scheduler, "producer", None),
        mock.patch.object(tasks.processar_rotina_diaria, "apply_async", side_effect=publicar),
    ):
        agendador = Scheduler(app, lazy=True)
        agendador.data = {}
        agendador.update_from_dict({ROTINA: settings.CELERY_BEAT_SCHEDULE[ROTINA]})
        for hora in range(24):
            relogio = relogio.replace(day=HOJE.day, hour=hora, minute=15, second=1)
            while agendador.tick() == 0:
                pass
    return horas


@pytest.mark.parametrize("fila_fora_as", [set(), {6}, {6, 9}], ids=["no ar", "fora às 6h", "fora até as 9h"])
def test_o_aviso_perdido_numa_passada_sai_na_seguinte_e_uma_vez_so(fila_fora_as: set[int]) -> None:
    mundo = Mundo()

    assert _um_dia_do_agendador(fila_fora_as) == [6, 9, 12]

    mundo.conferir_avisos_e_emails()
