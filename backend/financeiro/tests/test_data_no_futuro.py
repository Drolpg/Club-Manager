"""Pagamento, entrada, devolução e envio não aceitam data futura (RF-054, RF-071, RF-075, RF-078).

"Hoje" é o dia no fuso do clube. O relógio fica às 22h30 de 10/11 no clube, quando em UTC já é dia 11.
"""

from collections.abc import Iterator
from datetime import date, datetime, timedelta
from typing import Any

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient

from auditoria import public as auditoria
from financeiro import public
from financeiro.models import Entrada, Envio, Pagamento, Saida
from financeiro.services import entradas, pagamentos, saidas
from financeiro.tests.apoio_lancamentos import Livro, local, no_instante
from financeiro.tests.conftest import BASE_FIN
from kernel.dinheiro import Dinheiro
from kernel.errors import BusinessError

pytestmark = pytest.mark.django_db

AGORA = local(2026, 11, 10, 22, 30)
HOJE = date(2026, 11, 10)
AMANHA = date(2026, 11, 11)
MENSAGEM = "A data não pode estar no futuro."


@pytest.fixture(autouse=True)
def _relogio_fixo() -> Iterator[None]:
    with no_instante(AGORA):
        yield


def _pdf() -> SimpleUploadedFile:
    return SimpleUploadedFile("c.pdf", b"%PDF-1.4\n%%EOF\n", content_type="application/pdf")


def _saida_em_conferencia(livro: Livro) -> Saida:
    saida = livro.saida("200.00")
    livro.enviar(saida, "200.00")
    livro.prestar(saida, "150.00")
    return saida


def _pagar(livro: Livro, data: date) -> None:
    pagamentos.registrar(
        livro.devedor.id, livro.cobranca().id, forma="COMPROVANTE", data_pagamento=data, arquivo=_pdf()
    )


def _registrar_entrada(livro: Livro, data: date) -> None:
    entradas.registrar(
        livro.fin.id,
        categoria_id=livro.cat_entrada.id,
        valor=Dinheiro("10.00"),
        data=data,
        origem="Rifa",
        evidencia_texto="TED",
    )


def _devolver(livro: Livro, data: date) -> None:
    saidas.devolver_sobra(
        livro.solicitante.id,
        _saida_em_conferencia(livro).id,
        valor=Dinheiro("50.00"),
        data_devolucao=data,
        evidencia_texto="Pix",
    )


def _devolver_pela_api_publica(livro: Livro, data: date) -> None:
    public.registrar_devolucao_de_saida(
        categoria_id=livro.cat_entrada.id,
        valor=Dinheiro("50.00"),
        data=data,
        origem="Sobra",
        referencia="Pix",
        registrada_por_id=livro.fin.id,
        saida_id=_saida_em_conferencia(livro).id,
    )


COMANDOS = [
    pytest.param(_pagar, "data_pagamento", Pagamento, id="pagamento"),
    pytest.param(_registrar_entrada, "data", Entrada, id="entrada"),
    pytest.param(_devolver, "data", Entrada, id="devolucao"),
    pytest.param(_devolver_pela_api_publica, "data", Entrada, id="devolucao-pela-api-publica"),
]


@pytest.mark.parametrize(("comando", "campo", "modelo"), COMANDOS)
def test_data_futura_e_recusada_no_campo_e_nada_e_gravado(comando: Any, campo: str, modelo: Any) -> None:
    livro = Livro()

    with pytest.raises(BusinessError) as recusa:
        comando(livro, AMANHA)

    assert (recusa.value.code, recusa.value.status) == ("DATA_FUTURA", 422)
    assert recusa.value.details == {campo: [MENSAGEM]}
    assert not modelo.objects.exists()


@pytest.mark.parametrize(("comando", "campo", "modelo"), COMANDOS)
@pytest.mark.parametrize("data", [HOJE, HOJE - timedelta(days=40)])
def test_hoje_e_o_passado_valem(comando: Any, campo: str, modelo: Any, data: date) -> None:
    comando(Livro(), data)

    assert getattr(modelo.objects.get(), campo) == data


def _enviar(livro: Livro, saida: Saida, enviado_em: datetime | None) -> None:
    saidas.enviar_recurso(
        livro.fin.id, saida.id, valor=Dinheiro("100.00"), arquivo=_pdf(), enviado_em=enviado_em
    )


def test_envio_com_data_futura_e_recusado_e_a_saida_segue_aguardando() -> None:
    livro = Livro()
    saida = livro.saida("100.00")

    with pytest.raises(BusinessError) as recusa:
        _enviar(livro, saida, local(2026, 11, 11, 0))

    assert (recusa.value.code, recusa.value.details) == ("DATA_FUTURA", {"enviado_em": [MENSAGEM]})
    saida.refresh_from_db()
    assert saida.situacao == "AGUARDANDO_ENVIO"
    assert not Envio.objects.exists()


@pytest.mark.parametrize(
    ("informado", "gravado"),
    [
        (None, AGORA),
        (local(2026, 11, 3, 9), local(2026, 11, 3, 9)),
        (local(2026, 11, 10, 23, 59), local(2026, 11, 10, 23, 59)),
    ],
)
def test_a_data_do_envio_vale_ate_hoje_e_fica_na_auditoria(
    informado: datetime | None, gravado: datetime
) -> None:
    livro = Livro()
    saida = livro.saida("100.00")

    _enviar(livro, saida, informado)

    assert Envio.objects.get().enviado_em == gravado
    (registro,) = [r for r in auditoria.historico_do_item("saida", saida.id) if r.acao == "RECURSO_ENVIADO"]
    assert datetime.fromisoformat(str(registro.dados["enviado_em"])) == gravado


def _cliente(usuario: Any) -> APIClient:
    cliente = APIClient()
    cliente.force_authenticate(user=usuario)
    return cliente


def test_as_quatro_rotas_respondem_422_com_o_campo() -> None:
    livro = Livro()
    cobranca = livro.cobranca().id
    a_enviar = livro.saida("100.00").id
    em_conferencia = _saida_em_conferencia(livro).id
    entrada = {
        "categoria_id": str(livro.cat_entrada.id),
        "valor": "10.00",
        "data": "2026-11-11",
        "origem": "Rifa",
        "evidencia_texto": "TED",
    }
    pagamento = {"forma": "COMPROVANTE", "data_pagamento": "2026-11-11", "comprovante": _pdf()}
    devolucao = {"valor": "50.00", "data": "2026-11-11", "evidencia_texto": "Pix"}
    envio = {"valor": "100.00", "enviado_em": "2026-11-11T00:00:00-03:00", "comprovante": _pdf()}
    pedidos: list[tuple[Any, str, str, dict[str, Any]]] = [
        (livro.devedor, f"cobrancas/{cobranca}/pagamentos/", "data_pagamento", pagamento),
        (livro.fin, "entradas/", "data", entrada),
        (livro.solicitante, f"saidas/{em_conferencia}/devolucoes/", "data", devolucao),
        (livro.fin, f"saidas/{a_enviar}/envios/", "enviado_em", envio),
    ]
    for usuario, rota, campo, corpo in pedidos:
        resposta = _cliente(usuario).post(f"{BASE_FIN}{rota}", corpo, format="multipart")

        assert resposta.status_code == 422, (rota, resposta.content)
        assert resposta.json()["error"] == {
            "code": "DATA_FUTURA",
            "message": MENSAGEM,
            "details": {campo: [MENSAGEM]},
        }
