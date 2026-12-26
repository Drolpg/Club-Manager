"""Parte 5: Inadimplência, convocação, justificativa, perdão e renegociação (CA-35 a CA-41)."""

import uuid
from datetime import timedelta
from decimal import Decimal
from typing import Any

import pytest

from auditoria import public as auditoria
from financeiro import tipos
from financeiro.domain.autorizacao import PERM_COBRANCAS_CRIAR, PERM_DIVIDAS_DECIDIR
from financeiro.tests.conftest import (
    BASE_FIN,
    client,
    conceder_permissoes,
    criar_cobranca,
    erro,
    garantir_categoria,
    garantir_chave_pix,
    garantir_motivo,
    hoje_local,
    notificacoes_do,
    novo_diretor,
)

pytestmark = pytest.mark.django_db


def _cenario() -> dict[str, Any]:
    admin = novo_diretor("admin", admin=True)
    c_admin = client(admin)
    emissor = novo_diretor("emissor")
    decisor = novo_diretor("decisor")
    devedor = novo_diretor("devedor")
    outro = novo_diretor("outro")
    conceder_permissoes(emissor, PERM_COBRANCAS_CRIAR)
    conceder_permissoes(decisor, PERM_DIVIDAS_DECIDIR)
    conceder_permissoes(outro)

    cat_id = garantir_categoria(c_admin)
    garantir_chave_pix(c_admin, padrao=True)
    m_divida = garantir_motivo(c_admin, tipos.DECISAO_DIVIDA_DECIDIR, "Deliberação da diretoria")
    return {
        "admin": admin,
        "c_admin": c_admin,
        "emissor": emissor,
        "c_emissor": client(emissor),
        "decisor": decisor,
        "c_decisor": client(decisor),
        "devedor": devedor,
        "c_devedor": client(devedor),
        "outro": outro,
        "c_outro": client(outro),
        "cat_id": cat_id,
        "m_divida": m_divida,
    }


def _criar_atrasada(
    ctx: dict[str, Any], *, limite_dias: int = 10, valor: str = "300.00", dias_apos_venc: int = 1
) -> tuple[dict[str, Any], Any]:
    from financeiro.services import rotina_diaria

    hoje = hoje_local()
    venc = hoje + timedelta(days=1)
    cob = criar_cobranca(
        ctx["c_emissor"],
        devedor_id=ctx["devedor"].id,
        categoria_id=ctx["cat_id"],
        valor=valor,
        vencimento=venc,
        limite_de_inadimplencia=limite_dias,
    )
    rotina_diaria.executar(venc + timedelta(days=dias_apos_venc))
    return cob, venc


def test_ca35_convocacao_automatica_no_limite_e_respeito_aos_dias_pausados() -> None:
    from financeiro.services import rotina_diaria

    ctx = _cenario()
    cob, venc = _criar_atrasada(ctx, limite_dias=10)

    # Simula 4 dias pausados por questionamento resolvido (novo limite = venc + 10 + 4 = venc + 14)
    from financeiro.models import Cobranca

    c_obj = Cobranca.objects.get(pk=cob["id"])
    c_obj.dias_pausados_inadimplencia = 4
    c_obj.save(update_fields=["dias_pausados_inadimplencia"])

    # 13 dias após vencimento ainda está no limite estendido pela pausa -> não convoca
    res_antes = rotina_diaria.executar(venc + timedelta(days=13))
    assert res_antes["convocadas"] == 0

    # 14 dias após vencimento -> convoca uma única vez
    res_no_dia = rotina_diaria.executar(venc + timedelta(days=14))
    assert res_no_dia["convocadas"] == 1
    assert rotina_diaria.executar(venc + timedelta(days=15))["convocadas"] == 0

    det = ctx["c_devedor"].get(f"{BASE_FIN}cobrancas/{cob['id']}/").json()
    assert det["tem_convocacao_aberta"] is True
    assert det["convocacao"]["convocado_em"] is not None
    assert "justificar_divida" in det["acoes"]

    hist = ctx["c_emissor"].get(f"{BASE_FIN}cobrancas/{cob['id']}/historico/").json()
    conv_reg = [h for h in hist if h["acao"] == "COBRANCA_DEVEDOR_CONVOCADO"]
    assert len(conv_reg) == 1
    assert conv_reg[0]["ator"] is None

    assert any(n["tipo"] == tipos.NOTIF_DEVEDOR_CONVOCADO for n in notificacoes_do(ctx["c_devedor"]))
    assert any(n["tipo"] == tipos.NOTIF_CONVOCACAO_FINANCEIRO for n in notificacoes_do(ctx["c_decisor"]))


def test_devedor_desativado_e_convocado_sem_aviso_e_a_divida_dele_pode_ser_decidida() -> None:
    """Decidido em 25/12/2026: sem a convocação, o financeiro não perdoa nem renegocia (RF-066)."""
    from financeiro.services import rotina_diaria
    from notificacoes.models import Notificacao

    ctx = _cenario()
    cob, venc = _criar_atrasada(ctx, limite_dias=5)
    desativacao = ctx["c_admin"].post(f"/api/v1/acesso/usuarios/{ctx['devedor'].id}/desativar/")
    assert desativacao.status_code < 300, desativacao.content

    assert rotina_diaria.executar(venc + timedelta(days=5))["convocadas"] == 1

    assert not Notificacao.objects.filter(
        destinatario_id=ctx["devedor"].id, tipo=tipos.NOTIF_DEVEDOR_CONVOCADO
    ).exists()
    assert any(n["tipo"] == tipos.NOTIF_CONVOCACAO_FINANCEIRO for n in notificacoes_do(ctx["c_decisor"]))
    resposta = ctx["c_decisor"].post(
        f"{BASE_FIN}cobrancas/{cob['id']}/perdoar/",
        {"motivo_id": ctx["m_divida"], "texto": "Saiu da diretoria"},
        format="json",
    )
    assert resposta.status_code == 200, resposta.content


def test_ca36_justificar_divida_exclusiva_devedor_e_exige_convocacao() -> None:
    from financeiro.services import rotina_diaria

    ctx = _cenario()
    cob, venc = _criar_atrasada(ctx, limite_dias=5)

    # Antes da convocação não há convocação aberta
    resp_sem_conv = ctx["c_devedor"].post(
        f"{BASE_FIN}cobrancas/{cob['id']}/justificar-divida/",
        {"texto": "Aguardando pagamento"},
        format="json",
    )
    assert erro(resp_sem_conv) == (422, "SEM_CONVOCACAO_ABERTA")

    rotina_diaria.executar(venc + timedelta(days=5))

    # Outro usuário não pode justificar
    resp_outro = ctx["c_outro"].post(
        f"{BASE_FIN}cobrancas/{cob['id']}/justificar-divida/",
        {"texto": "Terceiro falando"},
        format="json",
    )
    assert erro(resp_outro) == (403, "SO_O_DEVEDOR")

    resp_ok = ctx["c_devedor"].post(
        f"{BASE_FIN}cobrancas/{cob['id']}/justificar-divida/",
        {"texto": "Salário atrasado neste mês."},
        format="json",
    )
    assert resp_ok.status_code == 200, resp_ok.content
    det = resp_ok.json()
    assert det["convocacao"]["justificativa_do_devedor"] == "Salário atrasado neste mês."
    assert det["convocacao"]["justificada_em"] is not None

    hist = ctx["c_emissor"].get(f"{BASE_FIN}cobrancas/{cob['id']}/historico/").json()
    assert any(h["acao"] == "COBRANCA_DIVIDA_JUSTIFICADA" for h in hist)
    assert any(n["tipo"] == tipos.NOTIF_DIVIDA_JUSTIFICADA for n in notificacoes_do(ctx["c_decisor"]))


def test_ca37_perdoar_divida_atrasada_fecha_convocacao_e_bloqueia_devedor() -> None:
    from financeiro.services import rotina_diaria

    ctx = _cenario()
    hoje = hoje_local()
    aberta = criar_cobranca(
        ctx["c_emissor"],
        devedor_id=ctx["devedor"].id,
        categoria_id=ctx["cat_id"],
        vencimento=hoje + timedelta(days=5),
    )

    # Cobrança ainda ABERTA não pode ser perdoada
    resp_aberta = ctx["c_decisor"].post(
        f"{BASE_FIN}cobrancas/{aberta['id']}/perdoar/",
        {"motivo_id": ctx["m_divida"], "texto": "Ainda não venceu"},
        format="json",
    )
    assert erro(resp_aberta) == (422, "NAO_ESTA_ATRASADA")

    cob, venc = _criar_atrasada(ctx, limite_dias=5)
    rotina_diaria.executar(venc + timedelta(days=5))

    # Sem permissão -> 403; próprio devedor com permissão -> 403 DEVEDOR_NAO_DECIDE
    assert erro(
        ctx["c_outro"].post(
            f"{BASE_FIN}cobrancas/{cob['id']}/perdoar/",
            {"motivo_id": ctx["m_divida"], "texto": "Sem perm"},
            format="json",
        )
    ) == (403, "PERMISSION_DENIED")

    conceder_permissoes(ctx["devedor"], PERM_DIVIDAS_DECIDIR)
    assert erro(
        ctx["c_devedor"].post(
            f"{BASE_FIN}cobrancas/{cob['id']}/perdoar/",
            {"motivo_id": ctx["m_divida"], "texto": "Autoperdão"},
            format="json",
        )
    ) == (403, "DEVEDOR_NAO_DECIDE")

    resp_ok = ctx["c_decisor"].post(
        f"{BASE_FIN}cobrancas/{cob['id']}/perdoar/",
        {"motivo_id": ctx["m_divida"], "texto": "Caso excepcional aprovado."},
        format="json",
    )
    assert resp_ok.status_code == 200, resp_ok.content
    det = resp_ok.json()
    assert det["situacao"] == "PERDOADA"
    assert det["perdao"]["texto"] == "Caso excepcional aprovado."
    assert det["tem_convocacao_aberta"] is False
    assert det["convocacao"]["decisao"] == "PERDOAR"
    assert det["acoes"] == []

    hist = ctx["c_emissor"].get(f"{BASE_FIN}cobrancas/{cob['id']}/historico/").json()
    assert any(h["acao"] == "COBRANCA_PERDOADA" for h in hist)
    assert any(n["tipo"] == tipos.NOTIF_DIVIDA_DECIDIDA for n in notificacoes_do(ctx["c_devedor"]))


def test_ca38_ca39_inv_ren_renegociar_atrasada_cria_parcelas_e_eh_atomica() -> None:
    from financeiro.models import Cobranca, NaoPodeApagar, Renegociacao
    from financeiro.services import rotina_diaria

    ctx = _cenario()
    cob, venc = _criar_atrasada(ctx, limite_dias=5, valor="300.00")
    rotina_diaria.executar(venc + timedelta(days=5))
    hoje = hoje_local()

    # Lista vazia falha sem alterar a cobrança
    resp_vazia = ctx["c_decisor"].post(
        f"{BASE_FIN}cobrancas/{cob['id']}/renegociar/",
        {"motivo_id": ctx["m_divida"], "texto": "Sem parcelas", "parcelas": []},
        format="json",
    )
    assert erro(resp_vazia) == (422, "PARCELAS_INVALIDAS")

    # Parcela 2 no passado deve desfazer toda a transação (INV-REN-02): nem parcela 1, nem Renegociacao
    resp_inval = ctx["c_decisor"].post(
        f"{BASE_FIN}cobrancas/{cob['id']}/renegociar/",
        {
            "motivo_id": ctx["m_divida"],
            "texto": "Segunda parcela inválida",
            "parcelas": [
                {"valor": "150.00", "vencimento": (hoje + timedelta(days=10)).isoformat()},
                {"valor": "150.00", "vencimento": (hoje - timedelta(days=1)).isoformat()},
            ],
        },
        format="json",
    )
    assert erro(resp_inval) == (422, "VENCIMENTO_NO_PASSADO")
    assert Cobranca.objects.filter(cobranca_origem_id=cob["id"]).count() == 0
    assert Renegociacao.objects.filter(cobranca_original_id=cob["id"]).count() == 0
    assert Cobranca.objects.get(pk=cob["id"]).situacao == "ATRASADA"

    # Renegociação válida em 2 parcelas
    p1_venc = hoje + timedelta(days=15)
    p2_venc = hoje + timedelta(days=45)
    resp_ok = ctx["c_decisor"].post(
        f"{BASE_FIN}cobrancas/{cob['id']}/renegociar/",
        {
            "motivo_id": ctx["m_divida"],
            "texto": "Acordo em 2x.",
            "parcelas": [
                {"valor": "120.00", "vencimento": p1_venc.isoformat()},
                {"valor": "130.00", "vencimento": p2_venc.isoformat()},
            ],
        },
        format="json",
    )
    assert resp_ok.status_code == 200, resp_ok.content
    det = resp_ok.json()
    assert det["situacao"] == "RENEGOCIADA"
    assert det["tem_convocacao_aberta"] is False
    assert det["renegociacao"]["quantidade_parcelas"] == 2
    assert Decimal(det["renegociacao"]["valor_acordado"]) == Decimal("250.00")
    assert len(det["parcelas"]) == 2
    assert all(p["cobranca_origem_id"] == cob["id"] for p in det["parcelas"])
    assert all(p["situacao"] == "ABERTA" for p in det["parcelas"])

    # Renegociação é imutável (INV-REN-01)
    reneg_obj = Renegociacao.objects.get(cobranca_original_id=cob["id"])
    reneg_obj.decisao_texto = "Alterado"
    with pytest.raises(NaoPodeApagar):
        reneg_obj.save()

    hist_orig = ctx["c_emissor"].get(f"{BASE_FIN}cobrancas/{cob['id']}/historico/").json()
    assert any(h["acao"] == "COBRANCA_RENEGOCIADA" for h in hist_orig)
    for p in det["parcelas"]:
        hist_p = ctx["c_emissor"].get(f"{BASE_FIN}cobrancas/{p['id']}/historico/").json()
        assert any(h["acao"] == "COBRANCA_CRIADA" for h in hist_p)


def test_ca40_ca41_manter_divida_fecha_convocacao_e_mantem_atrasada() -> None:
    from financeiro.services import rotina_diaria

    ctx = _cenario()
    cob, venc = _criar_atrasada(ctx, limite_dias=5)

    # Sem convocação aberta -> erro
    assert erro(
        ctx["c_decisor"].post(
            f"{BASE_FIN}cobrancas/{cob['id']}/manter-divida/",
            {"motivo_id": ctx["m_divida"], "texto": "Manter sem convocação"},
            format="json",
        )
    ) == (422, "SEM_CONVOCACAO_ABERTA")

    rotina_diaria.executar(venc + timedelta(days=5))

    conceder_permissoes(ctx["devedor"], PERM_DIVIDAS_DECIDIR)
    assert erro(
        ctx["c_devedor"].post(
            f"{BASE_FIN}cobrancas/{cob['id']}/manter-divida/",
            {"motivo_id": ctx["m_divida"], "texto": "Autodecisão"},
            format="json",
        )
    ) == (403, "DEVEDOR_NAO_DECIDE")

    resp_ok = ctx["c_decisor"].post(
        f"{BASE_FIN}cobrancas/{cob['id']}/manter-divida/",
        {"motivo_id": ctx["m_divida"], "texto": "Cobrança mantida integralmente."},
        format="json",
    )
    assert resp_ok.status_code == 200, resp_ok.content
    det = resp_ok.json()
    assert det["situacao"] == "ATRASADA"
    assert det["tem_convocacao_aberta"] is False
    assert det["convocacao"]["decisao"] == "MANTER"
    assert "manter_divida" not in det["acoes"]
    det_dev = ctx["c_devedor"].get(f"{BASE_FIN}cobrancas/{cob['id']}/").json()
    assert "registrar_pagamento" in det_dev["acoes"]

    hist = ctx["c_emissor"].get(f"{BASE_FIN}cobrancas/{cob['id']}/historico/").json()
    assert any(h["acao"] == "COBRANCA_DIVIDA_MANTIDA" for h in hist)
    assert any(n["tipo"] == tipos.NOTIF_DIVIDA_DECIDIDA for n in notificacoes_do(ctx["c_devedor"]))


@pytest.mark.parametrize("acao", ["perdoar", "renegociar", "manter-divida"])
@pytest.mark.parametrize("sem_motivo", [{}, {"motivo_id": None}], ids=["ausente", "nulo"])
def test_decisao_de_divida_sem_motivo_e_recusada_e_nao_grava_nada(
    acao: str, sem_motivo: dict[str, None]
) -> None:
    from financeiro.models import Cobranca, Renegociacao
    from financeiro.services import rotina_diaria

    ctx = _cenario()
    cob, venc = _criar_atrasada(ctx, limite_dias=5)
    rotina_diaria.executar(venc + timedelta(days=5))
    rota = f"{BASE_FIN}cobrancas/{cob['id']}/"

    def gravado() -> tuple[Any, ...]:
        return (
            ctx["c_devedor"].get(rota).json(),
            Cobranca.objects.count(),
            Renegociacao.objects.count(),
            auditoria.historico_do_item("cobranca", uuid.UUID(cob["id"])),
            notificacoes_do(ctx["c_devedor"]),
            notificacoes_do(ctx["c_decisor"]),
        )

    antes = gravado()
    assert (antes[0]["situacao"], antes[0]["tem_convocacao_aberta"]) == ("ATRASADA", True)
    corpo: dict[str, Any] = {**sem_motivo, "texto": "Decidido em reunião"}
    if acao == "renegociar":
        vencimento = (hoje_local() + timedelta(days=30)).isoformat()
        corpo["parcelas"] = [{"valor": "300.00", "vencimento": vencimento}]

    resposta = ctx["c_decisor"].post(f"{rota}{acao}/", corpo, format="json")

    assert resposta.status_code == 400, resposta.content
    assert erro(resposta) == (400, "VALIDATION_ERROR")
    assert "motivo_id" in resposta.json()["error"]["details"]
    assert gravado() == antes


@pytest.mark.parametrize("situacao", ["PERDOADA", "CANCELADA", "RENEGOCIADA"])
def test_cobranca_encerrada_sem_pagamento_nao_gera_aviso_de_vencimento_nem_de_atraso(situacao: str) -> None:
    from financeiro.services import rotina_diaria

    ctx = _cenario()
    corpo: dict[str, Any] = {"motivo_id": ctx["m_divida"]}
    if situacao == "CANCELADA":
        venc = hoje_local() + timedelta(days=1)
        cob = criar_cobranca(
            ctx["c_emissor"], devedor_id=ctx["devedor"].id, categoria_id=ctx["cat_id"], vencimento=venc
        )
        corpo["motivo_id"] = garantir_motivo(ctx["c_admin"], tipos.DECISAO_COBRANCA_CANCELAR)
        quem, acao = ctx["c_admin"], "cancelar"
    else:
        cob, venc = _criar_atrasada(ctx, limite_dias=10)
        quem, acao = ctx["c_decisor"], "perdoar"
        if situacao == "RENEGOCIADA":
            # A parcela vence longe: é uma cobrança nova, com os avisos dela, fora dos dias conferidos.
            longe = (hoje_local() + timedelta(days=200)).isoformat()
            acao, corpo["parcelas"] = "renegociar", [{"valor": "300.00", "vencimento": longe}]
    encerrada = quem.post(f"{BASE_FIN}cobrancas/{cob['id']}/{acao}/", corpo, format="json")
    assert encerrada.status_code == 200, encerrada.content
    assert encerrada.json()["situacao"] == situacao

    # Outra cobrança igual, ainda aberta: mostra que a rotina avisaria nestes mesmos dias.
    aberta = criar_cobranca(
        ctx["c_emissor"],
        devedor_id=ctx["devedor"].id,
        categoria_id=ctx["cat_id"],
        vencimento=venc,
        limite_de_inadimplencia=10,
    )

    def avisos_de(cobranca_id: str) -> list[tuple[str, str]]:
        return [
            (quem_recebe, n["tipo"])
            for quem_recebe in ("c_devedor", "c_emissor", "c_decisor")
            for n in notificacoes_do(ctx[quem_recebe])
            if n["item_id"] == cobranca_id
        ]

    def historico() -> list[auditoria.Registro]:
        return list(auditoria.historico_do_item("cobranca", uuid.UUID(cob["id"])))

    antes = (avisos_de(cob["id"]), historico())
    passos = [rotina_diaria.executar(venc + timedelta(days=d)) for d in (-3, 0, 1, 10, 60)]

    # Cada aviso saiu uma vez, e foi o da cobrança aberta.
    for aviso in ("lembretes_3_dias", "lembretes_vencimento", "atrasadas", "convocadas"):
        assert sum(p[aviso] for p in passos) == 1, aviso
    assert {tipo for _, tipo in avisos_de(aberta["id"])} >= {
        tipos.NOTIF_LEMBRETE_3_DIAS,
        tipos.NOTIF_VENCIMENTO_HOJE,
        tipos.NOTIF_ATRASADA_DEVEDOR,
        tipos.NOTIF_ATRASADA_FINANCEIRO,
        tipos.NOTIF_DEVEDOR_CONVOCADO,
        tipos.NOTIF_CONVOCACAO_FINANCEIRO,
    }
    assert (avisos_de(cob["id"]), historico()) == antes
    assert ctx["c_devedor"].get(f"{BASE_FIN}cobrancas/{cob['id']}/").json()["situacao"] == situacao
