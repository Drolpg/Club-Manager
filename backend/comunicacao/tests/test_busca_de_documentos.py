"""A busca de documentos ignora acento e maiúscula, como as outras (RF-172)."""

from datetime import date
from typing import Any

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile

from comunicacao.services import documentos
from tests import apoio
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db

DOCUMENTOS = "/api/v1/comunicacao/documentos/"


def _ata(papeis: dict[str, Usuario], titulo: str) -> None:
    documentos.registrar_ata(
        papeis["atas"].id,
        titulo=titulo,
        descricao="",
        data_da_reuniao=date(2026, 10, 30),
        arquivo=SimpleUploadedFile("ata.pdf", b"%PDF-1.4\n", content_type="application/pdf"),
    )


def _titulos(papeis: dict[str, Usuario], **parametros: Any) -> list[str]:
    resposta = apoio.cliente_de(papeis["leitor"]).get(DOCUMENTOS, parametros)
    assert resposta.status_code == 200, resposta.content
    return [item["titulo"] for item in resposta.json()["itens"]]


def test_a_busca_de_documentos_ignora_acento_e_maiuscula(papeis: dict[str, Usuario]) -> None:
    _ata(papeis, "Ata da reunião de outubro")
    _ata(papeis, "REUNIAO extra")
    _ata(papeis, "Desconto de 10%")

    achados = ["REUNIAO extra", "Ata da reunião de outubro"]
    assert _titulos(papeis, titulo="reuniao") == achados
    assert _titulos(papeis, titulo="reunião") == achados
    assert _titulos(papeis, titulo="REUNIÃO") == achados
    assert _titulos(papeis, titulo="10%") == ["Desconto de 10%"]
    assert _titulos(papeis, titulo="__") == []
