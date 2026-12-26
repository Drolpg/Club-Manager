"""Tipos de item distintos nos avisos sobre usuário (RF-169).

Cadastro concluído usa `cadastro_de_usuario`; classificação, papel de admin e concessão individual usam
`conta_propria`; diretor desativado com cobranças em aberto (do financeiro) usa `diretor_desativado`.
O `item_tipo` `"usuario"` da auditoria não muda.
"""

from collections.abc import Iterator
from datetime import UTC, datetime
from typing import Any
from unittest import mock

import pytest
from rest_framework.test import APIClient

from acesso import public as acesso
from auditoria import public as auditoria
from kernel import events
from notificacoes.models import Notificacao
from tests import apoio
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db

ACESSO = "/api/v1/acesso/"
PERMISSOES = "/api/v1/permissoes/"
FINANCEIRO = "/api/v1/financeiro/"

AGORA = datetime(2026, 6, 15, 12, 0, tzinfo=UTC)
VENCIMENTO = "2026-06-25"


@pytest.fixture(autouse=True)
def _executar_na_hora_o_que_roda_depois_do_commit() -> Iterator[None]:
    with mock.patch("django.db.transaction.on_commit", side_effect=lambda funcao, **_: funcao()):
        yield


def _uma_notificacao(tipo: str, **filtros: Any) -> Notificacao:
    lista = list(Notificacao.objects.filter(tipo=tipo, **filtros).order_by("criada_em", "id"))
    assert len(lista) == 1, f"Esperava 1 notificação de {tipo}, vieram {len(lista)}"
    return lista[0]


def test_cadastro_concluido_usa_item_tipo_cadastro_de_usuario(admin: Usuario) -> None:
    novo = apoio.criar_diretor("novo.aviso")

    events.publish(acesso.CadastroConcluido(usuario_id=novo.id))

    aviso = _uma_notificacao("acesso.cadastro_concluido", destinatario_id=admin.id)
    assert aviso.item_tipo == "cadastro_de_usuario"
    assert aviso.item_id == novo.id
    assert aviso.caminho == f"/admin/usuarios/{novo.id}"


def test_avisos_ao_proprio_usuario_usam_item_tipo_conta_propria(
    admin: Usuario, diretor: Usuario, client_admin: APIClient
) -> None:
    cargo = next(c for c in client_admin.get(f"{PERMISSOES}cargos/").json() if c["nome"] == "Tesoureiro")
    resp_class = client_admin.put(
        f"{PERMISSOES}usuarios/{diretor.id}/classificacao/",
        {"cargo_id": cargo["id"], "setor_ids": []},
        format="json",
    )
    assert resp_class.status_code == 200

    resp_admin = client_admin.post(f"{ACESSO}usuarios/{diretor.id}/tornar-admin/")
    assert resp_admin.status_code == 200

    resp_conc = client_admin.post(
        f"{PERMISSOES}concessoes/",
        {"permissao": "convites.gerenciar", "alvo_tipo": "USUARIO", "alvo_id": str(diretor.id)},
        format="json",
    )
    assert resp_conc.status_code == 201

    for tipo in (
        "permissoes.classificacao_alterada",
        "acesso.papel_de_admin_alterado",
        "permissoes.concessao_individual_alterada",
    ):
        aviso = _uma_notificacao(tipo, destinatario_id=diretor.id)
        assert aviso.item_tipo == "conta_propria", tipo
        assert aviso.item_id == diretor.id
        assert aviso.caminho == "/"

    # A auditoria continua registrando o usuário com `item_tipo="usuario"`.
    acoes_auditadas = [r.acao for r in auditoria.historico_do_item("usuario", diretor.id)]
    assert "PAPEL_DE_ADMIN_DADO" in acoes_auditadas


def test_diretor_desativado_com_cobrancas_usa_item_tipo_diretor_desativado(
    admin: Usuario, client_admin: APIClient
) -> None:
    devedor = apoio.criar_diretor("dev.aviso")
    apoio.dar_cargo(devedor)
    financeiro = apoio.criar_diretor("fin.aviso")
    apoio.dar_cargo(financeiro)
    apoio.conceder(financeiro, "cobrancas.criar")
    client_fin = apoio.cliente_de(financeiro)

    chave = client_admin.post(
        f"{FINANCEIRO}chaves-pix/",
        {
            "tipo": "EMAIL",
            "chave": "pix.aviso@clube.org.br",
            "nome_recebedor": "Clube Exemplo",
            "cidade": "São Paulo",
            "padrao": True,
        },
        format="json",
    )
    assert chave.status_code == 201, chave.content

    categorias = client_admin.get(f"{FINANCEIRO}categorias/", {"natureza": "ENTRADA"}).json()
    cat_id = next(c["id"] for c in categorias if c["nome"] == "Mensalidade")

    with mock.patch("django.utils.timezone.now", return_value=AGORA):
        cobranca = client_fin.post(
            f"{FINANCEIRO}cobrancas/",
            {
                "devedor_id": str(devedor.id),
                "categoria_id": cat_id,
                "descricao": "Mensalidade de junho",
                "valor": "100.00",
                "vencimento": VENCIMENTO,
            },
            format="json",
        )
        assert cobranca.status_code == 201, cobranca.content

        desativar = client_admin.post(f"{ACESSO}usuarios/{devedor.id}/desativar/")
        assert desativar.status_code == 200, desativar.content

    aviso = _uma_notificacao("financeiro.diretor_desativado_com_cobrancas", destinatario_id=financeiro.id)
    assert aviso.item_tipo == "diretor_desativado"
    assert aviso.item_id == devedor.id
    assert aviso.caminho == "/cobrancas"

    # A auditoria da desativação continua em `item_tipo="usuario"`.
    acoes_auditadas = [r.acao for r in auditoria.historico_do_item("usuario", devedor.id)]
    assert "USUARIO_DESATIVADO" in acoes_auditadas
