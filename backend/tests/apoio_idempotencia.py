"""Apoio aos testes da chave de idempotência (ADR-030): atores, corpos e uma saída com sobra a devolver."""

import uuid
from typing import Any

from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient

from financeiro.domain.autorizacao import (
    PERM_ENTRADAS_REGISTRAR,
    PERM_ENTRADAS_VALIDAR,
    PERM_GASTOS_APROVAR,
    PERM_SAIDAS_ENVIAR,
)
from financeiro.models import Saida
from financeiro.services import gastos, saidas
from financeiro.tests.apoio_concorrencia import garantir_setor
from financeiro.tests.conftest import (
    BASE_FIN,
    client,
    conceder_permissoes,
    garantir_categoria,
    garantir_motivo,
    novo_diretor,
)
from kernel.dinheiro import Dinheiro
from tests.apoio import Usuario, versao_atual_de

ENTRADAS = f"{BASE_FIN}entradas/"
PDF = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n"


def nova_chave() -> str:
    return str(uuid.uuid4())


def pdf(nome: str = "comprovante.pdf", conteudo: bytes = PDF) -> SimpleUploadedFile:
    return SimpleUploadedFile(nome, conteudo, content_type="application/pdf")


def enviar(cliente: APIClient, rota: str, corpo: Any, chave: str | None, formato: str = "json") -> Any:
    cabecalhos = {} if chave is None else {"Idempotency-Key": chave}
    return cliente.post(rota, corpo, format=formato, headers=cabecalhos)


class Cenario:
    """Quem registra entradas, quem as valida (e é avisado) e a categoria."""

    def __init__(self) -> None:
        self.c_admin = client(novo_diretor("adm", admin=True))
        self.registrador = self.novo_registrador()
        self.validador = novo_diretor("val")
        conceder_permissoes(self.validador, PERM_ENTRADAS_VALIDAR)
        self.categoria_id = garantir_categoria(self.c_admin)

    @staticmethod
    def novo_registrador() -> Usuario:
        registrador = novo_diretor("reg")
        conceder_permissoes(registrador, PERM_ENTRADAS_REGISTRAR)
        return registrador

    def corpo(self, **extra: Any) -> dict[str, Any]:
        return {
            "categoria_id": self.categoria_id,
            "valor": "150.00",
            "data": "2026-03-10",
            "origem": "Patrocinador Exemplo",
            "evidencia_texto": "TED",
            **extra,
        }

    def corpo_da_devolucao(self) -> dict[str, Any]:
        return {"valor": "50.00", "categoria_id": self.categoria_id, "evidencia_texto": "Pix"}

    def saida_com_sobra(self) -> tuple[Usuario, uuid.UUID]:
        """Quem pediu o gasto e a saída em conferência: 200 enviados, 100 gastos, 100 a devolver."""
        financeiro, solicitante = novo_diretor("fin"), novo_diretor("sol")
        conceder_permissoes(financeiro, PERM_GASTOS_APROVAR, PERM_SAIDAS_ENVIAR)
        conceder_permissoes(solicitante)
        solicitacao = gastos.abrir_solicitacao(
            solicitante.id,
            descricao="Arbitragem",
            categoria_id=uuid.UUID(garantir_categoria(self.c_admin, natureza="SAIDA")),
            setor_id=garantir_setor(self.c_admin),
            itens=[{"descricao": "Arbitragem", "valor": "200.00"}],
        )
        resposta = client(financeiro).post(
            f"/api/v1/aprovacoes/solicitacoes/{solicitacao.id}/aprovar/",
            {
                "versao": versao_atual_de(solicitacao.id),
                "motivo_id": garantir_motivo(self.c_admin, "solicitacao.aprovar"),
                "texto": "Ok",
            },
        )
        assert resposta.status_code == 200, resposta.content
        saida_id = Saida.objects.get(solicitacao_id=solicitacao.id).id
        saidas.enviar_recurso(financeiro.id, saida_id, valor=Dinheiro("200.00"), arquivo=pdf())
        saidas.prestar_contas(solicitante.id, saida_id, valor=Dinheiro("100.00"), descricao="Recibo")
        return solicitante, saida_id


def rota_das_devolucoes(saida_id: uuid.UUID) -> str:
    return f"{BASE_FIN}saidas/{saida_id}/devolucoes/"
