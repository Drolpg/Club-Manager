"""A auditoria não copia o nome do arquivo nem a origem do dinheiro: podem trazer dado pessoal (RNF-13)."""

import uuid

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone

from auditoria.models import RegistroDeAuditoria
from comunicacao.models import CategoriaDeDocumento
from comunicacao.services import documentos
from financeiro.models import CategoriaFinanceira
from financeiro.services import entradas, gastos
from kernel.dinheiro import Dinheiro
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db

_PESSOA = "Fulano_de_Tal"


def _arquivo() -> SimpleUploadedFile:
    return SimpleUploadedFile(f"recibo_{_PESSOA}.pdf", b"%PDF-1.4\n%%EOF\n", content_type="application/pdf")


def _tudo_o_que_foi_gravado() -> str:
    return str(list(RegistroDeAuditoria.objects.values_list("acao", "dados", "justificativa")))


def test_entrada_cotacao_e_documento_ficam_sem_o_texto_digitado(admin: Usuario) -> None:
    categoria = CategoriaFinanceira.objects.get(nome="Patrocínio", natureza="ENTRADA")
    entradas.registrar(
        admin.id,
        categoria_id=categoria.id,
        valor=Dinheiro("10.00"),
        data=timezone.localdate(),
        origem=_PESSOA,
        evidencia_texto="Pix",
    )
    gastos.upload_cotacao(admin.id, _arquivo())
    documentos.enviar_documento(
        admin.id,
        titulo="Estatuto",
        categoria_id=uuid.UUID(str(CategoriaDeDocumento.objects.filter(ativa=True)[0].id)),
        arquivo=_arquivo(),
    )

    gravado = _tudo_o_que_foi_gravado()

    assert "ENTRADA_REGISTRADA" in gravado
    assert "COTACAO_ENVIADA" in gravado
    assert "DOCUMENTO" in gravado
    assert _PESSOA not in gravado
