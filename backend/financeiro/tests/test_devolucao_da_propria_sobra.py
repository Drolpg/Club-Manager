"""Quem pediu o gasto não decide a devolução da própria sobra, mesmo registrada por outra pessoa (RN-012)."""

import uuid
from typing import Any

import pytest
from django.utils import timezone

from acesso.services import usuarios
from financeiro.domain.autorizacao import PERM_ENTRADAS_VALIDAR
from financeiro.models import Entrada
from financeiro.tests.apoio_lancamentos import Livro
from financeiro.tests.conftest import BASE_FIN, client, conceder_permissoes, erro
from kernel.errors import BusinessError

pytestmark = pytest.mark.django_db


class _DevolvidaPorOutro:
    """A pessoa foi desativada, outra devolveu a sobra por ela, e ela voltou podendo validar entradas."""

    def __init__(self) -> None:
        self.livro = Livro()
        self.quem_pediu = self.livro.solicitante
        conceder_permissoes(self.quem_pediu, PERM_ENTRADAS_VALIDAR)
        saida = self.livro.saida("100.00")
        self.livro.enviar(saida, "100.00")
        usuarios.desativar(ator=self.livro.admin, usuario_id=self.quem_pediu.id)
        resposta = self.livro.c_fin.post(
            f"{BASE_FIN}saidas/{saida.id}/devolucoes/",
            {"valor": "20.00", "evidencia_texto": "Devolvido em mãos"},
            format="json",
        )
        assert resposta.status_code == 201, resposta.content
        usuarios.reativar(ator=self.livro.admin, usuario_id=self.quem_pediu.id)
        self.quem_pediu.refresh_from_db()
        self.devolucao = Entrada.objects.get()

    def acoes(self, usuario: Any) -> list[str]:
        acoes: list[str] = client(usuario).get(f"{BASE_FIN}entradas/{self.devolucao.id}/").json()["acoes"]
        return acoes

    def decidir(self, usuario: Any, rota: str, motivo: uuid.UUID) -> Any:
        return client(usuario).post(
            f"{BASE_FIN}entradas/{self.devolucao.id}/{rota}/", {"motivo_id": str(motivo)}, format="json"
        )


@pytest.mark.parametrize("admin", [False, True])
def test_quem_pediu_o_gasto_nao_valida_nem_rejeita_a_propria_sobra(admin: bool) -> None:
    caso = _DevolvidaPorOutro()
    if admin:
        usuarios.tornar_admin(ator=caso.livro.admin, usuario_id=caso.quem_pediu.id)
        caso.quem_pediu.refresh_from_db()

    assert not {"validar", "rejeitar"} & set(caso.acoes(caso.quem_pediu))
    for rota, motivo in (("validar", caso.livro.m_val_e), ("rejeitar", caso.livro.m_rej_e)):
        resposta = caso.decidir(caso.quem_pediu, rota, motivo)
        assert erro(resposta) == (403, "SOLICITANTE_NAO_LIQUIDA")
        assert "conferir" in resposta.json()["error"]["message"]
    caso.devolucao.refresh_from_db()
    assert caso.devolucao.situacao == "EM_VALIDACAO"


@pytest.mark.parametrize("comando", ["validar", "rejeitar"])
def test_o_modelo_tambem_recusa(comando: str) -> None:
    caso = _DevolvidaPorOutro()

    with pytest.raises(BusinessError) as recusa:
        getattr(caso.devolucao, comando)(
            por_id=caso.quem_pediu.id,
            motivo_id=caso.livro.m_val_e,
            motivo_texto="Conferido",
            texto="",
            agora=timezone.now(),
        )

    assert recusa.value.code == "SOLICITANTE_NAO_LIQUIDA"


def test_quem_registrou_segue_recusado_e_um_terceiro_valida() -> None:
    caso = _DevolvidaPorOutro()

    recusa = caso.decidir(caso.livro.fin, "validar", caso.livro.m_val_e)
    assert erro(recusa) == (403, "REGISTRADOR_NAO_VALIDA")
    assert caso.acoes(caso.livro.validador) == ["validar", "rejeitar"]
    aceita = caso.decidir(caso.livro.validador, "validar", caso.livro.m_val_e)
    assert aceita.json()["situacao"] == "VALIDADA"


def test_quem_pediu_um_gasto_continua_validando_as_outras_entradas() -> None:
    caso = _DevolvidaPorOutro()
    patrocinio = caso.livro.entrada("50.00")

    resposta = client(caso.quem_pediu).post(
        f"{BASE_FIN}entradas/{patrocinio.id}/validar/", {"motivo_id": str(caso.livro.m_val_e)}, format="json"
    )

    assert resposta.json()["situacao"] == "VALIDADA"
