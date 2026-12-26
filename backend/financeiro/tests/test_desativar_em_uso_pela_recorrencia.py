"""A chave Pix ou a categoria de uma recorrência ativa não é desativada (RN-032): ela pararia sem aviso.

A recorrência que já parou por isso, de antes desta regra, aparece no log e na contagem da rotina.
"""

import logging
import uuid
from collections.abc import Callable
from datetime import date
from functools import partial
from typing import Any

import pytest

from auditoria import public as auditoria
from financeiro.models import CategoriaFinanceira, ChavePix, Cobranca, Recorrencia
from financeiro.services import categorias, chaves_pix, recorrencias, rotina_diaria
from financeiro.tests.apoio_concorrencia import ao_mesmo_tempo, cruzar
from financeiro.tests.conftest import (
    BASE_FIN,
    client,
    garantir_categoria,
    garantir_chave_pix,
    novo_diretor,
)
from kernel.dinheiro import Dinheiro
from kernel.logging import JsonFormatter

pytestmark = pytest.mark.django_db

HOJE = date(2026, 3, 10)


class Mundo:
    def __init__(self) -> None:
        self.admin = novo_diretor("uso_adm", admin=True)
        self.c_admin = client(self.admin)
        self.devedor = novo_diretor("uso_dev")
        self.categoria_id = uuid.UUID(garantir_categoria(self.c_admin))
        self.chave_id = uuid.UUID(garantir_chave_pix(self.c_admin))

    def recorrencia(self) -> uuid.UUID:
        dados = recorrencias.criar(
            self.admin.id,
            devedor_id=self.devedor.id,
            periodicidade="MENSAL",
            a_partir_de=date(2026, 3, 1),
            **self.dados(),
        )
        return uuid.UUID(str(dados["id"]))

    def dados(self, **outros: Any) -> dict[str, Any]:
        return {
            "categoria_id": self.categoria_id,
            "descricao": "Mensalidade",
            "valor": Dinheiro("50.00"),
            "dia_vencimento": 12,
            "mes_vencimento": None,
            "antecedencia_dias": 5,
            "limite_de_inadimplencia": 30,
            "chave_pix_id": self.chave_id,
            **outros,
        }

    def desativar(self, item: str) -> Any:
        rota = {"chave": f"chaves-pix/{self.chave_id}", "categoria": f"categorias/{self.categoria_id}"}[item]
        return self.c_admin.post(f"{BASE_FIN}{rota}/desativar/")

    def ativo(self, item: str) -> bool:
        if item == "chave":
            return ChavePix.objects.get(pk=self.chave_id).ativa
        return CategoriaFinanceira.objects.get(pk=self.categoria_id).ativa


ITENS = [
    ("chave", "CHAVE_PIX_EM_USO", "chave_pix", "CHAVE_PIX_DESATIVADA"),
    ("categoria", "CATEGORIA_EM_USO", "categoria_financeira", "CATEGORIA_FINANCEIRA_DESATIVADA"),
]


@pytest.mark.parametrize(("item", "codigo", "item_tipo", "acao"), ITENS)
def test_desativar_o_que_uma_recorrencia_ativa_usa_e_recusado(
    item: str, codigo: str, item_tipo: str, acao: str
) -> None:
    mundo = Mundo()
    mundo.recorrencia()
    ultima = mundo.recorrencia()

    recusa = mundo.desativar(item)

    assert recusa.status_code == 409, recusa.content
    corpo = recusa.json()["error"]
    assert (corpo["code"], corpo["details"]) == (codigo, {"recorrencias": 2})
    assert "2 recorrências ativas usam" in corpo["message"]
    assert "antes de desativar" in corpo["message"]
    assert mundo.ativo(item)
    item_id = mundo.chave_id if item == "chave" else mundo.categoria_id
    assert acao not in [r.acao for r in auditoria.historico_do_item(item_tipo, item_id)]

    recorrencias.desativar(mundo.admin.id, ultima)
    assert "1 recorrência ativa usa" in mundo.desativar(item).json()["error"]["message"]


@pytest.mark.parametrize("item", ["chave", "categoria"])
def test_sem_recorrencia_ativa_que_use_desativa(item: str) -> None:
    mundo = Mundo()
    parada, trocada = mundo.recorrencia(), mundo.recorrencia()
    recorrencias.desativar(mundo.admin.id, parada)
    outra = (
        {"chave_pix_id": uuid.UUID(garantir_chave_pix(mundo.c_admin))}
        if item == "chave"
        else {"categoria_id": uuid.UUID(garantir_categoria(mundo.c_admin))}
    )
    recorrencias.editar(mundo.admin.id, trocada, **mundo.dados(**outra))

    assert mundo.desativar(item).status_code == 200
    assert not mundo.ativo(item)


@pytest.mark.parametrize("item", ["chave", "categoria"])
def test_a_rotina_registra_e_conta_a_recorrencia_que_ja_estava_parada(
    item: str, caplog: pytest.LogCaptureFixture
) -> None:
    mundo = Mundo()
    parada = mundo.recorrencia()
    if item == "chave":
        ChavePix.objects.filter(pk=mundo.chave_id).update(ativa=False, padrao=False)
    else:
        CategoriaFinanceira.objects.filter(pk=mundo.categoria_id).update(ativa=False)

    with caplog.at_level(logging.WARNING, logger="financeiro"):
        resultado = rotina_diaria.executar(HOJE)

    assert (resultado["recorrencias_geradas"], resultado["recorrencias_paradas"]) == (0, 1)
    # Pelo formatador da produção, que só escreve a mensagem: o que for em `extra` não chega ao log.
    [linha] = [JsonFormatter().format(r) for r in caplog.records if "recorrencia_parada" in r.getMessage()]
    assert f"recorrencia_id={parada}" in linha
    assert f"inativas={'categoria' if item == 'categoria' else 'chave_pix'}" in linha
    assert mundo.devedor.nome not in linha
    assert not Cobranca.objects.exists()


def _desativar_chave(mundo: Mundo) -> None:
    chaves_pix.desativar(ator_id=mundo.admin.id, chave_id=mundo.chave_id)


def _desativar_categoria(mundo: Mundo) -> None:
    categorias.desativar(ator_id=mundo.admin.id, categoria_id=mundo.categoria_id)


@pytest.mark.django_db(transaction=True)
@pytest.mark.parametrize(
    ("desativar", "modulo", "em_uso", "inativa"),
    [
        (_desativar_chave, chaves_pix, "CHAVE_PIX_EM_USO", "CHAVE_PIX_INATIVA"),
        (_desativar_categoria, categorias, "CATEGORIA_EM_USO", "CATEGORIA_INATIVA"),
    ],
    ids=["chave", "categoria"],
)
def test_criar_a_recorrencia_e_desativar_ao_mesmo_tempo_nao_deixa_uma_parada(
    desativar: Callable[[Mundo], None], modulo: Any, em_uso: str, inativa: str
) -> None:
    mundo = Mundo()
    criar, parar = mundo.recorrencia, partial(desativar, mundo)

    assert cruzar(criar, parar, modulo=recorrencias, funcao="_chave_pix_ativa") == ("sucesso", em_uso)
    Recorrencia.objects.update(ativa=False)
    assert cruzar(parar, criar, modulo=modulo, funcao="_buscar_bloqueada") == ("sucesso", inativa)
    assert not Recorrencia.objects.filter(ativa=True).exists()


@pytest.mark.django_db(transaction=True)
def test_duas_recorrencias_criadas_ao_mesmo_tempo_continuam_valendo() -> None:
    mundo = Mundo()

    assert ao_mesmo_tempo(mundo.recorrencia, mundo.recorrencia) == ("sucesso", "sucesso")
