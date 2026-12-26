"""Renomear categoria financeira e editar motivo guardam na auditoria o texto antigo e o novo."""

import pytest

from aprovacoes.models import MotivoDeDecisao
from aprovacoes.services import motivos
from auditoria import public as auditoria
from financeiro.services import categorias
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db


def test_renomear_a_categoria_financeira_registra_os_dois_nomes(admin: Usuario) -> None:
    categoria = categorias.criar(ator_id=admin.id, nome="Nome antigo", natureza="SAIDA")

    categorias.renomear(ator_id=admin.id, categoria_id=categoria.id, nome=" Nome novo ")

    registro = auditoria.historico_do_item("categoria_financeira", categoria.id)[-1]
    assert registro.acao == "CATEGORIA_FINANCEIRA_RENOMEADA"
    assert registro.dados == {
        "natureza": "SAIDA",
        "ativa": True,
        "nome_anterior": "Nome antigo",
        "nome": "Nome novo",
    }


def test_editar_o_motivo_registra_os_dois_textos(admin: Usuario) -> None:
    motivo = MotivoDeDecisao.objects.get(texto="Pedido duplicado")

    motivos.editar(ator_id=admin.id, motivo_id=motivo.id, texto=" Pedido repetido ")

    [registro] = auditoria.historico_do_item("motivo_de_decisao", motivo.id)
    assert registro.dados == {
        "tipo_de_decisao": motivo.tipo_de_decisao,
        "texto_anterior": "Pedido duplicado",
        "texto": "Pedido repetido",
    }
