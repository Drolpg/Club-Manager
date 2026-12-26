"""Cenário dos testes de complemento: uma saída de 100,00 com gasto de 160,00, em conferência.

Os cadastros são criados aqui, e não lidos dos dados semeados: um teste transacional anterior pode tê-los
esvaziado.
"""

import uuid
from typing import Any

from django.core.files.uploadedfile import SimpleUploadedFile

from financeiro import tipos
from financeiro.domain.autorizacao import (
    PERM_FINANCEIRO_ESTORNAR,
    PERM_GASTOS_APROVAR,
    PERM_SAIDAS_ENVIAR,
    PERM_SAIDAS_LIQUIDAR,
)
from financeiro.models import Complemento, Saida
from financeiro.tests.conftest import (
    BASE_APROV,
    BASE_FIN,
    client,
    conceder_permissoes,
    garantir_categoria,
    garantir_motivo,
    novo_diretor,
)
from tests.apoio import versao_atual_de

_PDF = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n"


def pdf(nome: str = "envio.pdf") -> SimpleUploadedFile:
    return SimpleUploadedFile(nome, _PDF, content_type="application/pdf")


class Cenario:
    """As pessoas e os comandos, pelas rotas. Cada comando devolve a resposta, para o teste conferir."""

    def __init__(self, *, enviado: str = "100.00", gasto: str = "160.00") -> None:
        admin = client(novo_diretor("cmp_adm", admin=True))
        self.solicitante = novo_diretor("cmp_sol")
        self.quem_envia = novo_diretor("cmp_env")
        self.quem_liquida = novo_diretor("cmp_liq")
        aprovador, quem_estorna = novo_diretor("cmp_apr"), novo_diretor("cmp_est")
        conceder_permissoes(self.solicitante)
        conceder_permissoes(self.quem_envia, PERM_SAIDAS_ENVIAR)
        conceder_permissoes(aprovador, PERM_GASTOS_APROVAR)
        conceder_permissoes(self.quem_liquida, PERM_SAIDAS_LIQUIDAR)
        conceder_permissoes(quem_estorna, PERM_FINANCEIRO_ESTORNAR)
        self.c_sol = client(self.solicitante)
        self.c_env = client(self.quem_envia)
        self.c_aprov = client(aprovador)
        self.c_liq = client(self.quem_liquida)
        self.c_est = client(quem_estorna)
        setor = admin.post(
            "/api/v1/permissoes/setores/", {"nome": f"Setor {uuid.uuid4().hex[:6]}"}, format="json"
        )
        assert setor.status_code == 201, setor.content
        self.setor_id = str(setor.json()["id"])
        self.categoria_id = garantir_categoria(admin, natureza="SAIDA")
        self.motivos = {
            comando: garantir_motivo(admin, f"solicitacao.{comando}")
            for comando in ("aprovar", "recusar", "contestar")
        }
        self.motivo_da_devolucao = garantir_motivo(admin, tipos.DECISAO_PRESTACAO_DEVOLVER)
        self.motivo_do_estorno = garantir_motivo(admin, tipos.DECISAO_ESTORNAR)
        self.saida = self._saida_em_conferencia(enviado, gasto)

    def _saida_em_conferencia(self, enviado: str, gasto: str) -> Saida:
        pedido = self.c_sol.post(
            f"{BASE_FIN}gastos/", self.conteudo("100.00", descricao="Viagem do time"), format="json"
        )
        assert pedido.status_code == 201, pedido.content
        assert self.decidir("aprovar", pedido.json()["id"]).status_code == 200
        saida = Saida.objects.get(solicitacao_id=pedido.json()["id"])
        envio = self.c_env.post(
            f"{BASE_FIN}saidas/{saida.id}/envios/",
            {"valor": enviado, "comprovante": pdf()},
            format="multipart",
        )
        assert envio.status_code == 201, envio.content
        assert self.prestar_contas(saida, gasto).status_code == 201
        return saida

    def prestar_contas(self, saida: Saida, valor: str) -> Any:
        return self.c_sol.post(
            f"{BASE_FIN}saidas/{saida.id}/prestacoes/",
            {"valor": valor, "descricao": "A tarifa subiu"},
            format="json",
        )

    def corrigir_prestacao(self, valor: str) -> None:
        """Quem liquida devolve a prestação, e quem pediu presta contas de novo."""
        devolucao = self.c_liq.post(
            f"{BASE_FIN}saidas/{self.saida.id}/devolver-prestacao/",
            {"motivo_id": self.motivo_da_devolucao, "texto": "Confira o valor"},
            format="json",
        )
        assert devolucao.status_code == 200, devolucao.content
        assert self.prestar_contas(self.saida, valor).status_code == 201

    def conteudo(self, valor: str, *, descricao: str = "Diferença da viagem") -> dict[str, Any]:
        """O conteúdo como a tela de aprovações o monta: sem dizer de qual saída é o complemento."""
        return {
            "descricao": descricao,
            "categoria_id": self.categoria_id,
            "setor_id": self.setor_id,
            "itens": [{"descricao": "Passagens", "valor": valor}],
        }

    def decidir(self, comando: str, solicitacao_id: Any) -> Any:
        corpo = {
            "versao": versao_atual_de(solicitacao_id),
            "motivo_id": self.motivos[comando],
            "texto": "",
        }
        if comando == "contestar":
            corpo["mensagem"] = "Detalhe os itens."
        return self.c_aprov.post(
            f"{BASE_APROV}solicitacoes/{solicitacao_id}/{comando}/", corpo, format="json"
        )

    def mandar(self, comando: str, solicitacao_id: Any, **corpo: Any) -> Any:
        """Comando de quem pediu: retirar, reenviar, reabrir, editar ou cancelar."""
        return self.c_sol.post(f"{BASE_APROV}solicitacoes/{solicitacao_id}/{comando}/", corpo, format="json")

    def pedir(self, valor: str = "30.00") -> Any:
        return self.c_sol.post(
            f"{BASE_FIN}saidas/{self.saida.id}/complementos/",
            {"itens": [{"descricao": "Diferença", "valor": valor}]},
            format="json",
        )

    def complemento(self, valor: str = "30.00", *, decisao: str | None = None) -> Complemento:
        resposta = self.pedir(valor)
        assert resposta.status_code == 201, resposta.content
        comp = Complemento.objects.get(pk=resposta.json()["id"])
        if decisao is not None:
            assert self.decidir(decisao, comp.solicitacao_id).status_code == 200
            comp.refresh_from_db()
        return comp

    def enviar(self, comp: Complemento, valor: str = "30.00", *, comprovante: bool = True) -> Any:
        corpo: dict[str, Any] = {"valor": valor, "complemento_id": str(comp.id)}
        if comprovante:
            corpo["comprovante"] = pdf("complemento.pdf")
        return self.c_env.post(f"{BASE_FIN}saidas/{self.saida.id}/envios/", corpo, format="multipart")

    def liquidar(self, justificativa: str = "Sem reembolso") -> Any:
        return self.c_liq.post(
            f"{BASE_FIN}saidas/{self.saida.id}/liquidar/", {"justificativa": justificativa}, format="json"
        )

    def estornar(self) -> Any:
        return self.c_est.post(
            f"{BASE_FIN}saidas/{self.saida.id}/estornar/",
            {"motivo_id": self.motivo_do_estorno, "justificativa": "Pago em dobro"},
            format="json",
        )

    def detalhe(self) -> dict[str, Any]:
        """O detalhe como quem envia o vê."""
        resposta = self.c_env.get(f"{BASE_FIN}saidas/{self.saida.id}/")
        assert resposta.status_code == 200, resposta.content
        dados: dict[str, Any] = resposta.json()
        return dados

    def acoes_no_historico(self) -> list[str]:
        """As ações sobre complementos no histórico da saída, da mais antiga para a mais nova."""
        resposta = self.c_sol.get(f"{BASE_FIN}saidas/{self.saida.id}/historico/")
        assert resposta.status_code == 200, resposta.content
        itens = sorted(resposta.json(), key=lambda item: str(item["criado_em"]))
        return [item["acao"] for item in itens if item["acao"].startswith("COMPLEMENTO_")]
