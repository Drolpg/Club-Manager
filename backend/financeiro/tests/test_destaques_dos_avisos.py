"""O valor e o vencimento que saem em linhas próprias no e-mail são os que o texto do aviso diz (RF-195)."""

from datetime import timedelta
from typing import Any

import pytest

from financeiro import tipos
from financeiro.services import questionamentos, rotina_diaria
from financeiro.services.avisos import reais
from financeiro.tests.apoio_lancamentos import Livro
from financeiro.tests.cenario_de_complemento import Cenario
from notificacoes.models import Notificacao

pytestmark = pytest.mark.django_db

Linhas = list[dict[str, str]]


def _valor(valor: str) -> dict[str, str]:
    return {"rotulo": "Valor", "valor": valor}


def _destaques(tipo: str, destinatario: Any = None) -> Linhas:
    """Os destaques do aviso daquele tipo, iguais para todos os que o receberam."""
    avisos = Notificacao.objects.filter(tipo=tipo)
    if destinatario is not None:
        avisos = avisos.filter(destinatario_id=destinatario.id)
    [primeiro, *outros] = [aviso.destaques for aviso in avisos]
    assert all(outro == primeiro for outro in outros)
    return list(primeiro)


def _cada_destaque_esta_no_texto() -> None:
    """O e-mail visual não diz nada que o texto não diga: o valor destacado sai de dentro dele."""
    for aviso in Notificacao.objects.all():
        for destaque in aviso.destaques:
            assert destaque["valor"] in aviso.texto, aviso.tipo


def test_a_cobranca_destaca_o_valor_e_o_vencimento() -> None:
    livro = Livro()
    cobranca = livro.cobranca("1234.50")
    vencimento = {"rotulo": "Vencimento", "valor": cobranca.vencimento.strftime("%d/%m/%Y")}
    rotina_diaria.executar(cobranca.vencimento - timedelta(days=3))
    rotina_diaria.executar(cobranca.vencimento)
    rotina_diaria.executar(cobranca.vencimento + timedelta(days=1))

    for tipo in (
        tipos.NOTIF_COBRANCA_CRIADA,
        tipos.NOTIF_LEMBRETE_3_DIAS,
        tipos.NOTIF_ATRASADA_DEVEDOR,
        tipos.NOTIF_ATRASADA_FINANCEIRO,
    ):
        assert _destaques(tipo) == [_valor("R$ 1.234,50"), vencimento], tipo
    # O texto diz "vence hoje", sem a data.
    assert _destaques(tipos.NOTIF_VENCIMENTO_HOJE) == [_valor("R$ 1.234,50")]
    _cada_destaque_esta_no_texto()


def test_o_pagamento_e_a_entrada_destacam_o_valor() -> None:
    livro = Livro()
    livro.cobranca_paga("80.00")
    livro.entrada_validada("1000.00")

    assert _destaques(tipos.NOTIF_PAGAMENTO_REGISTRADO) == [_valor("R$ 80,00")]
    assert _destaques(tipos.NOTIF_PAGAMENTO_VALIDADO) == [_valor("R$ 80,00")]
    assert _destaques(tipos.NOTIF_ENTRADA_REGISTRADA) == [_valor("R$ 1.000,00")]
    assert _destaques(tipos.NOTIF_ENTRADA_DECIDIDA) == [_valor("R$ 1.000,00")]
    _cada_destaque_esta_no_texto()


def test_a_saida_destaca_o_valor_de_cada_etapa() -> None:
    livro = Livro()
    livro.saida_liquidada("300.00", enviado="250.00", gasto="200.00", devolvido="50.00")

    assert _destaques(tipos.NOTIF_SAIDA_AGUARDANDO_ENVIO) == [_valor("R$ 300,00")]
    assert _destaques(tipos.NOTIF_RECURSO_ENVIADO) == [_valor("R$ 250,00")]
    assert _destaques(tipos.NOTIF_PRESTACAO_REGISTRADA) == [_valor("R$ 200,00")]
    assert _destaques(tipos.NOTIF_SAIDA_LIQUIDADA) == []
    _cada_destaque_esta_no_texto()


def test_o_complemento_destaca_o_valor_dele_e_nao_o_do_gasto() -> None:
    cenario = Cenario()
    cenario.complemento("30.00", decisao="aprovar")

    assert _destaques(tipos.NOTIF_COMPLEMENTO_APROVADO) == [_valor("R$ 30,00")]
    _cada_destaque_esta_no_texto()


def test_o_que_nao_se_paga_mais_nao_destaca_valor() -> None:
    """Um valor em destaque numa cobrança isenta, cancelada ou estornada se lê como algo a pagar."""
    livro = Livro()
    livro.isentar(livro.cobranca("10.00"))
    livro.cancelar(livro.cobranca("20.00"))
    livro.estornar_cobranca(livro.cobranca_paga("30.00"))
    contestada = livro.cobranca("40.00")
    questionamentos.questionar(ator_id=livro.devedor.id, cobranca_id=contestada.id, texto="Já paguei")

    assert _destaques(tipos.NOTIF_COBRANCA_ISENTA_OU_CANCELADA) == []
    assert _destaques(tipos.NOTIF_REGISTRO_ESTORNADO) == []
    assert _destaques(tipos.NOTIF_QUESTIONADA) == []


def test_o_recurso_que_nao_e_mais_para_enviar_nao_destaca_valor() -> None:
    cenario = Cenario()
    comp = cenario.complemento("30.00", decisao="aprovar")
    assert cenario.mandar("cancelar", comp.solicitacao_id, motivo="Engano").status_code == 200

    aviso = Notificacao.objects.filter(tipo=tipos.NOTIF_ENVIO_SUSPENSO).first()
    assert aviso is not None
    assert reais(comp.valor) in aviso.texto
    assert aviso.destaques == []
