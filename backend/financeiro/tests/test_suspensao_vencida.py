"""A rotina diária encerra a suspensão cujo período acabou, uma vez só (RF-064, RNF-10)."""

import uuid
from datetime import UTC, date, datetime, timedelta
from typing import Any

import pytest
from django.db import transaction

from acesso import public as acesso
from auditoria import public as auditoria
from financeiro import handlers
from financeiro.domain.autorizacao import PERM_COBRANCAS_CRIAR, PERM_COBRANCAS_SUSPENDER
from financeiro.models import Cobranca, Suspensao
from financeiro.services import rotina_diaria
from financeiro.tests.apoio_concorrencia import cruzar
from financeiro.tests.conftest import (
    BASE_FIN,
    client,
    conceder_permissoes,
    erro,
    garantir_categoria,
    garantir_chave_pix,
    notificacoes_do,
    novo_diretor,
)

pytestmark = pytest.mark.django_db

INICIO = date(2026, 5, 1)
FIM = date(2026, 5, 20)
DEPOIS = FIM + timedelta(days=1)


class Mundo:
    """Um diretor com mensalidade, quem cria a recorrência e quem suspende."""

    def __init__(self) -> None:
        c_admin = client(novo_diretor("sv_adm", admin=True))
        self.devedor, emissor, suspensor = (
            novo_diretor("sv_dev"),
            novo_diretor("sv_emi"),
            novo_diretor("sv_sus"),
        )
        conceder_permissoes(emissor, PERM_COBRANCAS_CRIAR)
        conceder_permissoes(suspensor, PERM_COBRANCAS_SUSPENDER)
        self.categoria_id = garantir_categoria(c_admin)
        self.chave_pix_id = garantir_chave_pix(c_admin)
        self.c_emissor, self.c_suspensor = client(emissor), client(suspensor)
        self.caixas = [c_admin, client(self.devedor), self.c_emissor, self.c_suspensor]

    def recorrencia(self, *, dia: int, antecedencia: int = 5) -> str:
        corpo = {
            "devedor_id": str(self.devedor.id),
            "categoria_id": self.categoria_id,
            "descricao": f"Mensalidade do dia {dia}",
            "valor": "200.00",
            "periodicidade": "MENSAL",
            "dia_vencimento": dia,
            "mes_vencimento": None,
            "antecedencia_dias": antecedencia,
            "limite_de_inadimplencia": 30,
            "chave_pix_id": self.chave_pix_id,
            "a_partir_de": "2026-05-01",
        }
        resposta = self.c_emissor.post(f"{BASE_FIN}recorrencias/", corpo, format="json")
        assert resposta.status_code == 201, resposta.content
        return str(resposta.json()["id"])

    def suspender(self, *, inicio: date = INICIO, fim: date | None = FIM) -> str:
        corpo = {
            "diretor_id": str(self.devedor.id),
            "inicio": inicio.isoformat(),
            "fim": fim.isoformat() if fim else None,
            "justificativa": "Licença médica",
        }
        resposta = self.c_suspensor.post(f"{BASE_FIN}suspensoes/", corpo, format="json")
        assert resposta.status_code == 201, resposta.content
        return str(resposta.json()["id"])

    def lista(self, **filtros: str) -> dict[str, dict[str, Any]]:
        resposta = self.c_suspensor.get(f"{BASE_FIN}suspensoes/", filtros)
        assert resposta.status_code == 200, resposta.content
        return {item["id"]: item for item in resposta.json()}

    def historico(self, suspensao_id: str) -> list[dict[str, Any]]:
        resposta = self.c_suspensor.get(f"{BASE_FIN}suspensoes/{suspensao_id}/historico/")
        assert resposta.status_code == 200, resposta.content
        return list(resposta.json())

    def avisos(self) -> list[int]:
        return [len(notificacoes_do(caixa)) for caixa in self.caixas]


def _encerradas(hoje: date) -> int:
    return rotina_diaria.executar(hoje)["suspensoes_encerradas"]


def _vencimentos() -> set[date]:
    return set(Cobranca.objects.values_list("vencimento", flat=True))


def _acoes(suspensao_id: str) -> list[str]:
    return [r.acao for r in auditoria.historico_do_item("suspensao", uuid.UUID(suspensao_id))]


def test_no_ultimo_dia_ainda_suspende_e_no_seguinte_encerra_uma_vez() -> None:
    mundo = Mundo()
    mundo.recorrencia(dia=FIM.day)
    suspensao_id = mundo.suspender()

    assert _encerradas(FIM) == 0
    assert mundo.lista()[suspensao_id]["situacao"] == "VIGENTE"
    assert _vencimentos() == set()

    assert _encerradas(DEPOIS) == 1
    linha = Suspensao.objects.values().get(pk=suspensao_id)
    assert _encerradas(DEPOIS) == 0
    assert _encerradas(DEPOIS + timedelta(days=1)) == 0
    assert Suspensao.objects.values().get(pk=suspensao_id) == linha
    assert _acoes(suspensao_id) == ["SUSPENSAO_CRIADA", "SUSPENSAO_ENCERRADA"]


def test_a_sem_fim_nunca_encerra_e_segue_suspendendo() -> None:
    mundo = Mundo()
    mundo.recorrencia(dia=10)
    suspensao_id = mundo.suspender(fim=None)

    assert [_encerradas(hoje) for hoje in (DEPOIS, date(2027, 5, 10), date(2036, 5, 10))] == [0, 0, 0]
    assert mundo.lista()[suspensao_id]["situacao"] == "VIGENTE"
    assert _vencimentos() == set()


def test_encerrar_nao_cria_cobranca_retroativa_nem_muda_a_geracao() -> None:
    """Dia 10 e dia 20 caem no período; o dia 21 é o primeiro fora dele e já é gerado antes do fim."""
    mundo = Mundo()
    for dia in (10, 20, 21):
        mundo.recorrencia(dia=dia)
    mundo.suspender()

    geradas = {
        hoje: rotina_diaria.executar(hoje)["recorrencias_geradas"]
        for hoje in (date(2026, 5, 5), date(2026, 5, 15), date(2026, 5, 16), FIM, DEPOIS, date(2026, 6, 5))
    }

    assert list(geradas.values()) == [0, 0, 1, 0, 0, 1]
    assert _vencimentos() == {date(2026, 5, 21), date(2026, 6, 10)}


def test_a_lista_e_o_historico_mostram_o_encerramento_pelo_sistema() -> None:
    mundo = Mundo()
    suspensao_id = mundo.suspender()
    antes = mundo.avisos()

    rotina_diaria.executar(DEPOIS)

    assert mundo.lista() == {}
    item = mundo.lista(todas="1")[suspensao_id]
    assert (item["situacao"], item["acoes"]) == ("ENCERRADA", [])
    assert item["encerrada_em"] is not None
    assert (item["inicio"], item["fim"]) == (INICIO.isoformat(), FIM.isoformat())
    criada, encerrada = mundo.historico(suspensao_id)
    assert (criada["acao"], encerrada["acao"]) == ("SUSPENSAO_CRIADA", "SUSPENSAO_ENCERRADA")
    assert encerrada["ator"] is None
    registro = auditoria.historico_do_item("suspensao", uuid.UUID(suspensao_id))[-1]
    assert registro.dados == {"fim": FIM.isoformat(), "data_referencia": DEPOIS.isoformat()}
    assert Suspensao.objects.get(pk=suspensao_id).encerrada_por_id is None
    assert mundo.avisos() == antes
    assert erro(mundo.c_suspensor.post(f"{BASE_FIN}suspensoes/{suspensao_id}/encerrar/")) == (
        422,
        "SUSPENSAO_JA_ENCERRADA",
    )


def test_a_primeira_passada_resolve_todas_as_ja_vencidas() -> None:
    mundo = Mundo()
    vencidas = {mundo.suspender(inicio=date(2025, mes, 1), fim=date(2025, mes, 15)) for mes in (1, 6, 12)}
    a_mao = mundo.suspender(inicio=date(2025, 3, 1), fim=date(2025, 3, 15))
    assert mundo.c_suspensor.post(f"{BASE_FIN}suspensoes/{a_mao}/encerrar/").status_code == 200
    ficam = {mundo.suspender(), mundo.suspender(fim=None), mundo.suspender(inicio=date(2026, 9, 1), fim=None)}
    linha_a_mao = Suspensao.objects.values().get(pk=a_mao)

    assert [_encerradas(FIM), _encerradas(FIM)] == [3, 0]

    assert set(mundo.lista()) == ficam
    assert {pk for pk, item in mundo.lista(todas="1").items() if item["situacao"] == "ENCERRADA"} == {
        *vencidas,
        a_mao,
    }
    assert Suspensao.objects.values().get(pk=a_mao) == linha_a_mao


@pytest.mark.django_db(transaction=True)
def test_duas_passadas_ao_mesmo_tempo_encerram_uma_vez() -> None:
    """A primeira para depois de auditar, ainda sem confirmar, e a segunda chega à mesma suspensão."""
    suspensao_id = Mundo().suspender()
    contagens: list[int] = []

    def passada() -> None:
        contagens.append(_encerradas(DEPOIS))

    assert cruzar(passada, passada, modulo=auditoria, funcao="registrar") == ("sucesso", "sucesso")

    assert sorted(contagens) == [0, 1]
    assert _acoes(suspensao_id) == ["SUSPENSAO_CRIADA", "SUSPENSAO_ENCERRADA"]


@pytest.mark.django_db(transaction=True)
@pytest.mark.parametrize("rotina_primeiro", [True, False], ids=["rotina primeiro", "desativação primeiro"])
def test_a_rotina_e_a_desativacao_do_diretor_ao_mesmo_tempo_encerram_uma_vez(rotina_primeiro: bool) -> None:
    mundo = Mundo()
    suspensao_id = mundo.suspender()
    evento = acesso.UsuarioDesativado(
        usuario_id=mundo.devedor.id, desativado_em=datetime(2026, 5, 21, 12, tzinfo=UTC)
    )

    def passada() -> None:
        rotina_diaria.executar(DEPOIS)

    def desativacao() -> None:
        with transaction.atomic():
            handlers.ao_desativar_usuario(evento)

    ordem = (passada, desativacao) if rotina_primeiro else (desativacao, passada)
    assert cruzar(*ordem, modulo=auditoria, funcao="registrar") == ("sucesso", "sucesso")

    esperada = "SUSPENSAO_ENCERRADA" if rotina_primeiro else "SUSPENSAO_ENCERRADA_DESATIVACAO"
    assert _acoes(suspensao_id) == ["SUSPENSAO_CRIADA", esperada]
