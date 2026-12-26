"""A prestação devolvida avisa quem pode refazê-la, com o texto certo para cada um (RF-076, RF-080)."""

from typing import Any

import pytest

from acesso.services import usuarios
from financeiro import tipos
from financeiro.domain.autorizacao import PERM_SAIDAS_LIQUIDAR
from financeiro.tests.apoio_lancamentos import Livro
from financeiro.tests.conftest import (
    BASE_FIN,
    client,
    conceder_permissoes,
    garantir_motivo,
    notificacoes_do,
    novo_diretor,
)

pytestmark = pytest.mark.django_db

MOTIVO = "Falta a nota fiscal"


class _Caso:
    def __init__(self) -> None:
        self.livro = Livro()
        self.dono = self.livro.solicitante
        self.outro = novo_diretor("liq_m10")
        conceder_permissoes(self.outro, PERM_SAIDAS_LIQUIDAR)
        self.motivo = garantir_motivo(self.livro.c_admin, tipos.DECISAO_PRESTACAO_DEVOLVER, MOTIVO)
        self.saida = self.livro.saida("100.00")
        self.livro.enviar(self.saida, "100.00")

    def desativar(self) -> None:
        usuarios.desativar(ator=self.livro.admin, usuario_id=self.dono.id)

    def reativar(self) -> None:
        usuarios.reativar(ator=self.livro.admin, usuario_id=self.dono.id)
        self.dono.refresh_from_db()

    def prestar_por_ele(self) -> None:
        resposta = self.livro.c_fin.post(
            f"{BASE_FIN}saidas/{self.saida.id}/prestacoes/",
            {"valor": "80.00", "descricao": "Nota entregue ao clube"},
            format="json",
        )
        assert resposta.status_code == 201, resposta.content

    def devolver(self) -> None:
        resposta = client(self.outro).post(
            f"{BASE_FIN}saidas/{self.saida.id}/devolver-prestacao/", {"motivo_id": self.motivo}, format="json"
        )
        assert resposta.status_code == 200, resposta.content

    def textos(self, usuario: Any) -> list[str]:
        return [
            n["texto"]
            for n in notificacoes_do(client(usuario))
            if n["tipo"] == tipos.NOTIF_PRESTACAO_DEVOLVIDA
        ]


def test_quem_prestou_as_proprias_contas_recebe_o_aviso_de_sempre() -> None:
    caso = _Caso()
    caso.livro.prestar(caso.saida, "80.00")

    caso.devolver()

    assert caso.textos(caso.dono) == [
        f"Sua prestação de contas de “Arbitragem” foi devolvida ({MOTIVO}). Ajuste e reenvie."
    ]
    assert not any(caso.textos(u) for u in (caso.livro.admin, caso.livro.fin, caso.outro))


def test_dono_reativado_e_avisado_da_prestacao_que_outro_fez_por_ele() -> None:
    caso = _Caso()
    caso.desativar()
    caso.prestar_por_ele()
    caso.reativar()

    caso.devolver()

    assert caso.textos(caso.dono) == [
        f"A prestação de contas de “Arbitragem”, feita por {caso.livro.fin.nome}, foi devolvida. "
        f"Ajuste e reenvie. Motivo: {MOTIVO}"
    ]
    # Com o dono de volta, quem prestou por ele receberia 403 ao refazer.
    assert caso.textos(caso.livro.fin) == []


def test_com_o_dono_desativado_avisa_quem_pode_refazer_menos_quem_devolveu() -> None:
    caso = _Caso()
    caso.livro.prestar(caso.saida, "80.00")
    caso.desativar()

    caso.devolver()

    esperado = [
        "A prestação de contas de “Arbitragem” foi devolvida. Ajuste e reenvie em nome de "
        f"{caso.dono.nome}, que pediu o gasto e foi desativado. Motivo: {MOTIVO}"
    ]
    assert caso.textos(caso.livro.admin) == esperado
    assert caso.textos(caso.livro.fin) == esperado
    assert caso.textos(caso.outro) == []
    assert caso.textos(caso.livro.validador) == []
