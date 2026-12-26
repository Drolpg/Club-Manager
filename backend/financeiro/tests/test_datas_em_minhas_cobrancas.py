"""As datas do pagamento em Minhas cobranças: quando foi registrado e o dia em que foi pago (CA-45).

O relógio é fixo. Por isso os clientes são autenticados à força: a sessão confere o horário.
"""

from collections.abc import Iterator
from datetime import date, datetime
from typing import Any
from unittest import mock
from zoneinfo import ZoneInfo

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework.test import APIClient

from financeiro.domain.autorizacao import PERM_COBRANCAS_CRIAR, PERM_PAGAMENTOS_VALIDAR
from financeiro.tests.conftest import (
    BASE_FIN,
    conceder_permissoes,
    criar_cobranca,
    garantir_categoria,
    garantir_chave_pix,
    garantir_motivo,
    novo_diretor,
)
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db

MINHAS = f"{BASE_FIN}minhas-cobrancas/"
CAMPOS = ("pagamento_registrado_em", "data_pagamento")
_PDF = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n"


def _dia(dia: int) -> datetime:
    return datetime(2026, 11, dia, 12, 0, tzinfo=ZoneInfo("America/Sao_Paulo"))


@pytest.fixture
def relogio() -> Iterator[mock.MagicMock]:
    with mock.patch.object(timezone, "now", return_value=_dia(10)) as agora:
        yield agora


def _cliente(usuario: Usuario) -> APIClient:
    autenticado = APIClient()
    autenticado.force_authenticate(user=usuario)
    return autenticado


class Cenario:
    def __init__(self) -> None:
        c_admin = _cliente(novo_diretor("admin", admin=True))
        emissor, validador = novo_diretor("emissor"), novo_diretor("validador")
        conceder_permissoes(emissor, PERM_COBRANCAS_CRIAR)
        conceder_permissoes(validador, PERM_PAGAMENTOS_VALIDAR)
        self.devedor = novo_diretor("devedor")
        self.gestao, self.validador = _cliente(emissor), _cliente(validador)
        self.do_devedor = _cliente(self.devedor)
        self._categoria = garantir_categoria(c_admin)
        self._pix = garantir_chave_pix(c_admin)
        self._motivos = {
            "validar": garantir_motivo(c_admin, "financeiro.pagamento_validar"),
            "rejeitar": garantir_motivo(c_admin, "financeiro.pagamento_rejeitar"),
        }

    def cobrar(self, devedor: Usuario | None = None) -> str:
        cobranca = criar_cobranca(
            self.gestao,
            devedor_id=(devedor or self.devedor).id,
            categoria_id=self._categoria,
            chave_pix_id=self._pix,
            vencimento=date(2026, 12, 10),
        )
        return str(cobranca["id"])

    def pagar(self, cobranca_id: str, dia: str) -> None:
        corpo = {
            "forma": "COMPROVANTE",
            "data_pagamento": dia,
            "comprovante": SimpleUploadedFile("comp.pdf", _PDF, content_type="application/pdf"),
        }
        resposta = self.do_devedor.post(
            f"{BASE_FIN}cobrancas/{cobranca_id}/pagamentos/", corpo, format="multipart"
        )
        assert resposta.status_code == 201, resposta.content

    def decidir(self, cobranca_id: str, decisao: str) -> None:
        resposta = self.validador.post(
            f"{BASE_FIN}cobrancas/{cobranca_id}/{decisao}-pagamento/",
            {"motivo_id": self._motivos[decisao]},
            format="json",
        )
        assert resposta.status_code == 200, resposta.content

    def minhas(self) -> list[dict[str, Any]]:
        resposta = self.do_devedor.get(MINHAS)
        assert resposta.status_code == 200, resposta.content
        itens: list[dict[str, Any]] = resposta.json()["itens"]
        return itens

    def datas(self) -> tuple[datetime | None, str | None]:
        (item,) = self.minhas()
        registrado = item["pagamento_registrado_em"]
        return (parse_datetime(registrado) if registrado else None, item["data_pagamento"])


@pytest.fixture
def cenario(relogio: mock.MagicMock) -> Cenario:
    return Cenario()


def test_sem_pagamento_as_duas_datas_sao_nulas(cenario: Cenario) -> None:
    cenario.cobrar()

    assert cenario.datas() == (None, None)


def test_as_datas_sao_as_do_envio_e_do_pagamento_e_nao_mudam_na_validacao(
    cenario: Cenario, relogio: mock.MagicMock
) -> None:
    cobranca = cenario.cobrar()
    relogio.return_value = _dia(20)
    cenario.pagar(cobranca, "2026-11-18")
    em_validacao = cenario.datas()
    relogio.return_value = _dia(25)
    cenario.decidir(cobranca, "validar")

    assert em_validacao == (_dia(20), "2026-11-18")
    assert cenario.minhas()[0]["situacao"] == "PAGA"
    assert cenario.datas() == em_validacao


def test_o_pagamento_rejeitado_nao_conta_e_o_novo_envio_troca_as_datas(
    cenario: Cenario, relogio: mock.MagicMock
) -> None:
    cobranca = cenario.cobrar()
    cenario.pagar(cobranca, "2026-11-09")
    cenario.decidir(cobranca, "rejeitar")
    depois_da_rejeicao = cenario.datas()
    relogio.return_value = _dia(22)
    cenario.pagar(cobranca, "2026-11-21")

    assert depois_da_rejeicao == (None, None)
    assert cenario.datas() == (_dia(22), "2026-11-21")


def test_so_o_devedor_recebe_as_datas_na_lista_dele(cenario: Cenario) -> None:
    cenario.pagar(cenario.cobrar(), "2026-11-09")
    outro = novo_diretor("outro")
    cenario.cobrar(outro)

    (do_outro,) = _cliente(outro).get(MINHAS).json()["itens"]
    da_gestao = cenario.gestao.get(f"{BASE_FIN}cobrancas/").json()["itens"]

    assert [do_outro[campo] for campo in CAMPOS] == [None, None]
    assert len(da_gestao) == 2
    assert all(campo not in item for item in da_gestao for campo in CAMPOS)


@pytest.mark.parametrize("lista", ["minhas-cobrancas", "cobrancas"])
def test_a_lista_nao_consulta_o_banco_por_item(cenario: Cenario, lista: str) -> None:
    client = cenario.do_devedor if lista == "minhas-cobrancas" else cenario.gestao

    def consultas(esperados: int) -> int:
        with CaptureQueriesContext(connection) as capturadas:
            itens = client.get(f"{BASE_FIN}{lista}/").json()["itens"]
        assert len(itens) == esperados
        return len(capturadas)

    cenario.pagar(cenario.cobrar(), "2026-11-09")
    com_uma = consultas(1)
    for _ in range(4):
        cenario.pagar(cenario.cobrar(), "2026-11-09")

    assert consultas(5) == com_uma


def test_a_lista_continua_dizendo_qual_tem_questionamento_aberto(cenario: Cenario) -> None:
    questionada, livre = cenario.cobrar(), cenario.cobrar()
    resposta = cenario.do_devedor.post(
        f"{BASE_FIN}cobrancas/{questionada}/questionar/", {"texto": "Já paguei."}, format="json"
    )
    assert resposta.status_code in (200, 201), resposta.content

    for itens in (cenario.minhas(), cenario.gestao.get(f"{BASE_FIN}cobrancas/").json()["itens"]):
        abertos = {item["id"]: item["tem_questionamento_aberto"] for item in itens}
        assert abertos == {questionada: True, livre: False}
