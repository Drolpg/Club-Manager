"""A auditoria da cobrança diz para qual chave Pix ela vai, e a chave que deixa de ser padrão ganha registro.

Da chave entra só o identificador: nunca a chave nem o recebedor (RF-026, RNF-13).
"""

import json
import uuid
from datetime import date, timedelta
from decimal import Decimal
from typing import Any

import pytest
from django.utils import timezone

from auditoria import public as auditoria
from financeiro import tipos
from financeiro.models import ChavePix, Cobranca, Recorrencia
from financeiro.services import chaves_pix, cobrancas, inadimplencia, rotina_diaria
from financeiro.tests.apoio_lancamentos import Livro
from financeiro.tests.conftest import garantir_chave_pix, garantir_motivo
from kernel.dinheiro import Dinheiro

pytestmark = pytest.mark.django_db


def _dados(cobranca: Cobranca, acao: str) -> dict[str, Any]:
    (registro,) = [r for r in auditoria.historico_do_item("cobranca", cobranca.id) if r.acao == acao]
    dados = dict(registro.dados)
    registrado = json.dumps(dados, ensure_ascii=False)
    assert cobranca.pix_chave not in registrado
    assert cobranca.pix_nome_recebedor not in registrado
    return dados


def _secundaria(livro: Livro) -> uuid.UUID:
    return uuid.UUID(garantir_chave_pix(livro.c_admin, padrao=False))


@pytest.mark.parametrize("escolhida", [True, False])
def test_cobranca_avulsa(escolhida: bool) -> None:
    livro = Livro()
    chave = _secundaria(livro) if escolhida else None

    cobranca = cobrancas.criar_avulsa(
        ator_id=livro.fin.id,
        devedor_id=livro.devedor.id,
        categoria_id=livro.cat_mensalidade.id,
        descricao="Mensalidade",
        valor=Dinheiro("100.00"),
        vencimento=timezone.localdate() + timedelta(days=5),
        chave_pix_id=chave,
    )

    dados = _dados(cobranca, "COBRANCA_CRIADA")
    assert set(dados) == {"devedor_id", "valor", "vencimento", "chave_pix_id"}
    assert dados["chave_pix_id"] == str(chave or livro.pix_id)


def test_cobranca_em_lote() -> None:
    livro = Livro()
    chave = _secundaria(livro)

    criadas = cobrancas.criar_lote(
        ator_id=livro.fin.id,
        devedor_ids=[livro.devedor.id, livro.solicitante.id],
        todos_ativos_com_cargo=False,
        categoria_id=livro.cat_mensalidade.id,
        descricao="Rateio",
        valor=Dinheiro("40.00"),
        vencimento=timezone.localdate() + timedelta(days=5),
        chave_pix_id=chave,
    )

    assert [_dados(c, "COBRANCA_CRIADA").get("chave_pix_id") for c in criadas] == [str(chave)] * 2


def test_parcela_da_renegociacao() -> None:
    livro = Livro()
    original = livro.cobranca("300.00")
    rotina_diaria.executar(original.vencimento + timedelta(days=1))
    # A chave da dívida foi desativada: as parcelas vão para a nova padrão, e é ela que fica no registro.
    nova = garantir_chave_pix(livro.c_admin, padrao=True)
    chaves_pix.desativar(ator_id=livro.admin.id, chave_id=livro.pix_id)

    inadimplencia.renegociar(
        ator_id=livro.admin.id,
        cobranca_id=original.id,
        motivo_id=uuid.UUID(garantir_motivo(livro.c_admin, tipos.DECISAO_DIVIDA_DECIDIR)),
        parcelas=[{"valor": "150.00", "vencimento": timezone.localdate() + timedelta(days=30)}] * 2,
    )

    parcelas = Cobranca.objects.filter(cobranca_origem=original)
    assert [_dados(p, "COBRANCA_CRIADA").get("chave_pix_id") for p in parcelas] == [nova] * 2


def test_cobranca_gerada_pela_recorrencia() -> None:
    livro = Livro()
    chave = _secundaria(livro)
    recorrencia = Recorrencia.objects.create(
        devedor_id=livro.devedor.id,
        categoria=livro.cat_mensalidade,
        descricao="Mensalidade",
        valor=Decimal("80.00"),
        periodicidade="MENSAL",
        dia_vencimento=10,
        antecedencia_dias=5,
        chave_pix_id=chave,
        a_partir_de=date(2026, 6, 1),
    )

    rotina_diaria.executar(date(2026, 6, 5))

    cobranca = Cobranca.objects.get(recorrencia=recorrencia)
    assert _dados(cobranca, "COBRANCA_GERADA_RECORRENCIA") == {
        "recorrencia_id": str(recorrencia.id),
        "competencia": "2026-06",
        "valor": "80.00",
        "chave_pix_id": str(chave),
    }


def _perdas(chave_id: uuid.UUID) -> list[auditoria.Registro]:
    historico = auditoria.historico_do_item("chave_pix", chave_id)
    return [r for r in historico if r.acao == "CHAVE_PIX_DEIXOU_DE_SER_PADRAO"]


@pytest.mark.parametrize("comando", ["marcar", "cadastrar"])
def test_a_chave_que_deixa_de_ser_padrao_ganha_registro_proprio(comando: str) -> None:
    livro = Livro()
    if comando == "marcar":
        nova = _secundaria(livro)
        chaves_pix.marcar_padrao(ator_id=livro.admin.id, chave_id=nova)
    else:
        nova = uuid.UUID(garantir_chave_pix(livro.c_admin, padrao=True))

    (registro,) = _perdas(livro.pix_id)
    assert registro.ator_id == livro.admin.id
    assert registro.dados == {"tipo": "EMAIL", "padrao": False, "ativa": True}
    assert not _perdas(nova)
    assert ChavePix.objects.get(padrao=True).id == nova


def test_marcar_a_que_ja_e_padrao_nao_registra_perda() -> None:
    livro = Livro()

    chaves_pix.marcar_padrao(ator_id=livro.admin.id, chave_id=livro.pix_id)

    assert not _perdas(livro.pix_id)
