"""Quem pediu o gasto saiu com o dinheiro na mão: outra pessoa acerta as contas (RF-012, RF-076, RF-078)."""

from typing import Any

import pytest

from acesso.services import usuarios
from auditoria import public as auditoria
from financeiro import tipos
from financeiro.domain.autorizacao import PERM_SAIDAS_LIQUIDAR
from financeiro.models import Entrada
from financeiro.services import entradas
from financeiro.tests.apoio_lancamentos import Livro
from financeiro.tests.conftest import (
    BASE_FIN,
    client,
    conceder_permissoes,
    erro,
    garantir_motivo,
    notificacoes_do,
    novo_diretor,
)

pytestmark = pytest.mark.django_db


class _SemDono:
    """A saída foi enviada, e quem a pediu saiu da diretoria antes de prestar contas."""

    def __init__(self, *, prestou: bool = False) -> None:
        self.livro = Livro()
        self.saida = self.livro.saida("100.00")
        self.livro.enviar(self.saida, "100.00")
        if prestou:
            self.livro.prestar(self.saida, "80.00")
        self.outro = novo_diretor("liq_m10")
        conceder_permissoes(self.outro, PERM_SAIDAS_LIQUIDAR)
        usuarios.desativar(ator=self.livro.admin, usuario_id=self.livro.solicitante.id)

    def ver(self, usuario: Any) -> dict[str, Any]:
        dados: dict[str, Any] = client(usuario).get(f"{BASE_FIN}saidas/{self.saida.id}/").json()
        return dados

    def comando(self, usuario: Any, rota: str, **corpo: Any) -> Any:
        return client(usuario).post(f"{BASE_FIN}saidas/{self.saida.id}/{rota}/", corpo, format="json")

    def prestar(self, usuario: Any, valor: str = "80.00") -> Any:
        return self.comando(usuario, "prestacoes", valor=valor, descricao="Nota entregue ao clube")


def test_quem_liquida_presta_contas_devolve_a_sobra_e_outro_liquida() -> None:
    caso = _SemDono()
    assert "prestar_contas" in caso.ver(caso.livro.fin)["acoes"]
    assert "devolver_sobra" in caso.ver(caso.livro.fin)["acoes"]

    assert caso.prestar(caso.livro.fin).status_code == 201
    devolucao = caso.comando(caso.livro.fin, "devolucoes", valor="20.00", evidencia_texto="Devolvido em mãos")
    assert devolucao.status_code == 201, devolucao.content
    entradas.validar(caso.livro.validador.id, Entrada.objects.get().id, motivo_id=caso.livro.m_val_e)

    assert caso.comando(caso.outro, "liquidar").json()["situacao"] == "LIQUIDADA"
    registro = next(
        r for r in auditoria.historico_do_item("saida", caso.saida.id) if r.acao == "PRESTACAO_REGISTRADA"
    )
    assert registro.ator_id == caso.livro.fin.id
    assert registro.dados["em_nome_de"] == str(caso.livro.solicitante.id)


def test_o_admin_tambem_acerta_as_contas() -> None:
    caso = _SemDono()

    assert caso.prestar(caso.livro.admin).status_code == 201


def test_quem_prestou_por_outro_nao_confere_nem_liquida() -> None:
    caso = _SemDono()
    caso.prestar(caso.livro.fin, "100.00")
    motivo = garantir_motivo(caso.livro.c_admin, tipos.DECISAO_PRESTACAO_DEVOLVER)

    assert erro(caso.comando(caso.livro.fin, "liquidar")) == (403, "QUEM_PRESTOU_NAO_LIQUIDA")
    assert erro(caso.comando(caso.livro.fin, "devolver-prestacao", motivo_id=motivo)) == (
        403,
        "QUEM_PRESTOU_NAO_LIQUIDA",
    )
    assert not {"liquidar", "devolver_prestacao"} & set(caso.ver(caso.livro.fin)["acoes"])
    assert {"liquidar", "devolver_prestacao"} <= set(caso.ver(caso.outro)["acoes"])


def test_prestacao_devolvida_avisa_quem_prestou() -> None:
    caso = _SemDono()
    caso.prestar(caso.livro.fin)
    motivo = garantir_motivo(caso.livro.c_admin, tipos.DECISAO_PRESTACAO_DEVOLVER)

    caso.comando(caso.outro, "devolver-prestacao", motivo_id=motivo)

    assert any(n["tipo"] == tipos.NOTIF_PRESTACAO_DEVOLVIDA for n in notificacoes_do(client(caso.livro.fin)))


def test_aviso_da_prestacao_diz_quem_prestou_e_nao_vai_para_ele() -> None:
    caso = _SemDono()
    caso.prestar(caso.livro.fin)

    aviso = next(
        n for n in notificacoes_do(client(caso.outro)) if n["tipo"] == tipos.NOTIF_PRESTACAO_REGISTRADA
    )
    assert aviso["texto"].startswith(caso.livro.fin.nome)
    assert not any(
        n["tipo"] == tipos.NOTIF_PRESTACAO_REGISTRADA for n in notificacoes_do(client(caso.livro.fin))
    )


def test_complemento_continua_so_de_quem_pediu() -> None:
    """O gasto acima do enviado se liquida com a justificativa, sem abrir pedido em nome de quem saiu."""
    caso = _SemDono()
    caso.prestar(caso.livro.fin, "150.00")

    assert "pedir_complemento" not in caso.ver(caso.outro)["acoes"]
    assert erro(caso.comando(caso.outro, "complementos", itens=[{"descricao": "x", "valor": "50.00"}])) == (
        403,
        "SO_O_SOLICITANTE",
    )


def test_quem_nao_liquida_continua_fora() -> None:
    caso = _SemDono()

    assert erro(caso.prestar(caso.livro.validador)) == (403, "SO_O_SOLICITANTE")


def test_com_o_solicitante_ativo_so_ele_presta_contas() -> None:
    livro = Livro()
    saida = livro.saida("100.00")
    livro.enviar(saida, "100.00")

    assert "prestar_contas" not in livro.c_fin.get(f"{BASE_FIN}saidas/{saida.id}/").json()["acoes"]
    resposta = livro.c_fin.post(
        f"{BASE_FIN}saidas/{saida.id}/prestacoes/", {"valor": "1.00", "descricao": "x"}, format="json"
    )
    assert erro(resposta) == (403, "SO_O_SOLICITANTE")


def test_quem_liquida_e_avisado_das_saidas_abertas_ao_desativar() -> None:
    caso = _SemDono()

    avisos = [
        n
        for n in notificacoes_do(client(caso.outro))
        if n["tipo"] == tipos.NOTIF_DIRETOR_DESATIVADO_COM_SAIDAS
    ]
    assert len(avisos) == 1
    assert "1 saída" in avisos[0]["texto"]


def test_sem_saida_aberta_nao_ha_aviso() -> None:
    livro = Livro()
    livro.saida_liquidada("50.00")
    usuarios.desativar(ator=livro.admin, usuario_id=livro.solicitante.id)

    assert not any(
        n["tipo"] == tipos.NOTIF_DIRETOR_DESATIVADO_COM_SAIDAS for n in notificacoes_do(client(livro.fin))
    )
