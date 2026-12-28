"""O que a pessoa fez continua registrado depois da anonimização, com o marcador no lugar do nome (RN-040).

A resposta de cada rota é lida antes e depois, e só o nome pode mudar.
"""

import json
from collections.abc import Iterator
from datetime import timedelta
from typing import Any
from unittest import mock

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from acesso.domain.anonimizacao import marcadores
from acesso.services import usuarios
from auditoria.models import RegistroDeAuditoria
from eventos.models import CategoriaDeEvento, Evento
from eventos.tests.conftest import aprovar
from financeiro.tests.apoio_lancamentos import Livro
from tests import apoio
from tests.apoio import SENHA, Usuario

pytestmark = pytest.mark.django_db

V1 = "/api/v1/"
NOMES = {"fin": "Quitéria Vasconcelos", "devedor": "Hermínio Prates", "solicitante": "Zoraide Bittencourt"}


@pytest.fixture(autouse=True)
def _executar_na_hora_o_que_roda_depois_do_commit() -> Iterator[None]:
    with mock.patch("django.db.transaction.on_commit", side_effect=lambda funcao, **_: funcao()):
        yield


class _Clube:
    """Três pessoas que fizeram um pouco de tudo, e o que ficou de cada uma."""

    def __init__(self) -> None:
        self.livro = Livro()
        for papel, nome in NOMES.items():
            Usuario.objects.filter(pk=getattr(self.livro, papel).pk).update(nome=nome)
            getattr(self.livro, papel).refresh_from_db()
        Usuario.objects.filter(pk=self.livro.fin.pk).update(admin=True)
        self.livro.fin.refresh_from_db()
        self.cobranca = self.livro.cobranca_paga()
        self.saida = self.livro.saida_liquidada()
        self.entrada = self.livro.entrada_validada()
        fala = apoio.cliente_de(self.livro.fin)
        self.comunicado = self._criar(
            fala, "comunicacao/comunicados/", tipo="COMUNICADO", titulo="Treino", texto="Domingo, às 9h."
        )
        self._criar(
            apoio.cliente_de(self.livro.devedor),
            f"comunicacao/comunicados/{self.comunicado}/comentarios/",
            texto="Combinado.",
        )
        self.evento = self._criar(
            fala,
            "eventos/",
            titulo="Amistoso",
            descricao="Jogo de fim de ano",
            inicio=(timezone.now() + timedelta(days=7)).isoformat(),
            local="Campo do bairro",
            categoria_id=str(CategoriaDeEvento.objects.get(nome="Jogo").id),
            envolve_custo=False,
        )
        # À espera de decisão, o evento impediria a anonimização.
        pedido = Evento.objects.get(pk=self.evento).solicitacao_do_evento_id
        assert pedido is not None
        aprovar(self.livro.admin, pedido)
        self.admin = apoio.cliente_de(self.livro.admin)

    def _criar(self, cliente: APIClient, rota: str, **corpo: Any) -> str:
        resposta = cliente.post(f"{V1}{rota}", corpo, format="json")
        assert resposta.status_code == 201, resposta.content
        return str(resposta.json()["id"])

    def rotas(self) -> list[str]:
        solicitacao = f"aprovacoes/solicitacoes/{self.saida.solicitacao_id}/"
        return [
            f"financeiro/cobrancas/{self.cobranca.id}/",
            f"financeiro/cobrancas/{self.cobranca.id}/historico/",
            "financeiro/cobrancas/",
            f"financeiro/saidas/{self.saida.id}/",
            f"financeiro/saidas/{self.saida.id}/historico/",
            "financeiro/saidas/",
            f"financeiro/entradas/{self.entrada.id}/",
            f"financeiro/entradas/{self.entrada.id}/historico/",
            solicitacao,
            f"comunicacao/comunicados/{self.comunicado}/",
            f"comunicacao/comunicados/{self.comunicado}/comentarios/",
            f"eventos/{self.evento}/",
            f"eventos/{self.evento}/historico/",
        ]

    def ler(self) -> dict[str, str]:
        lidas = {}
        for rota in self.rotas():
            resposta = self.admin.get(f"{V1}{rota}")
            assert resposta.status_code == 200, (rota, resposta.content)
            lidas[rota] = json.dumps(resposta.json(), ensure_ascii=False, sort_keys=True)
        return lidas

    def recibo(self) -> bytes:
        resposta = self.admin.get(f"{V1}financeiro/cobrancas/{self.cobranca.id}/recibo/")
        assert resposta.status_code == 200
        return bytes(resposta.content)

    def desativar_e_anonimizar(self, papeis: Any = NOMES) -> None:
        for papel in papeis:
            usuarios.desativar(ator=self.livro.admin, usuario_id=getattr(self.livro, papel).id)
        self.anonimizar(papeis)

    def anonimizar(self, papeis: Any = NOMES) -> None:
        for papel in papeis:
            pessoa = getattr(self.livro, papel)
            resposta = self.admin.post(
                f"{V1}acesso/usuarios/{pessoa.id}/anonimizar/",
                {
                    "pedido_em": timezone.localdate().isoformat(),
                    "nome_de_usuario": pessoa.nome_de_usuario,
                    "senha": SENHA,
                },
            )
            assert resposta.status_code == 200, resposta.content

    def com_marcadores(self, texto: str) -> str:
        for papel, nome in NOMES.items():
            texto = texto.replace(nome, marcadores(getattr(self.livro, papel).id).nome)
        return texto


def test_cada_registro_antigo_passa_a_mostrar_o_marcador_e_nada_mais_muda() -> None:
    clube = _Clube()
    # Desativar muda telas por conta própria (quem acerta as contas de quem saiu): fica fora da comparação.
    for papel in NOMES:
        usuarios.desativar(ator=clube.livro.admin, usuario_id=getattr(clube.livro, papel).id)
    antes = clube.ler()
    assert {rota for rota, texto in antes.items() if not any(n in texto for n in NOMES.values())} == set()

    clube.anonimizar()

    depois = clube.ler()
    for rota, texto in antes.items():
        assert depois[rota] == clube.com_marcadores(texto), rota


def test_o_recibo_novo_sai_com_o_marcador() -> None:
    clube = _Clube()
    nome, marcador = NOMES["devedor"], marcadores(clube.livro.devedor.id).nome
    antes = clube.recibo()
    assert nome.encode("cp1252") in antes

    clube.desativar_e_anonimizar()

    depois = clube.recibo()
    assert nome.encode("cp1252") not in depois
    assert marcador.encode("cp1252") in depois
    assert b"R$ 100,00" in depois


def test_nenhum_registro_de_auditoria_muda() -> None:
    clube = _Clube()
    antes = {r["id"]: r for r in RegistroDeAuditoria.objects.values()}

    clube.desativar_e_anonimizar()

    depois = {r["id"]: r for r in RegistroDeAuditoria.objects.values()}
    assert {chave: depois[chave] for chave in antes} == antes
    novos = [r["acao"] for chave, r in depois.items() if chave not in antes]
    assert sorted(novos) == ["CONTA_ANONIMIZADA"] * 3 + ["USUARIO_DESATIVADO"] * 3


def test_o_historico_da_conta_continua_completo() -> None:
    clube = _Clube()
    conta = clube.livro.devedor
    rota = f"{V1}acesso/usuarios/{conta.id}/historico/"

    clube.desativar_e_anonimizar(["devedor"])

    historico = clube.admin.get(rota).json()
    assert [r["acao"] for r in historico][:2] == ["CONTA_ANONIMIZADA", "USUARIO_DESATIVADO"]
    assert historico[0]["ator"]["nome"] == clube.livro.admin.nome
