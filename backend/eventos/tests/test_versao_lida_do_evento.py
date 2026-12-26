"""Quem aprova um evento aprova a versão que leu: se ele foi editado depois, a decisão é recusada (RF-089)."""

import threading
from typing import Any

import pytest
from django.db import connection, transaction

from aprovacoes import public as aprovacoes
from eventos.domain.situacao import SituacaoDoEvento
from eventos.models import CategoriaDeEvento, Evento
from eventos.services import eventos
from eventos.tests.conftest import daqui_a, decidir, diretor, proposta, recarregado
from tests import apoio
from tests.apoio import Usuario

_ESPERA = 30


def _editar(ator: Usuario, evento: Evento, titulo: str) -> None:
    eventos.editar(
        ator.id,
        evento.id,
        titulo=titulo,
        descricao=evento.descricao,
        inicio=evento.inicio,
        local=evento.local,
        categoria_id=evento.categoria_id,
        envolve_custo=evento.envolve_custo,
    )


def _conferir_que_nada_foi_decidido(evento: Evento, titulo: str) -> None:
    evento = recarregado(evento)
    assert (evento.situacao, evento.titulo) == (SituacaoDoEvento.EM_APROVACAO, titulo)
    solicitacao = aprovacoes.obter_solicitacao(evento.id_da_solicitacao_do_evento)
    assert (solicitacao.situacao, solicitacao.versao_atual) == (aprovacoes.Situacao.EM_ANALISE, 2)


@pytest.mark.django_db
def test_evento_editado_com_a_tela_de_quem_decide_aberta(papeis: dict[str, Usuario]) -> None:
    evento = eventos.propor(papeis["proponente"].id, **proposta())
    lida = apoio.versao_atual_de(evento.id_da_solicitacao_do_evento)
    _editar(papeis["proponente"], evento, "Festa de fim de ano")

    resposta = decidir(papeis["aprovador"], evento.id_da_solicitacao_do_evento, "aprovar", versao=lida)

    assert (resposta.status_code, resposta.json()["error"]["code"]) == (409, "VERSAO_DESATUALIZADA")
    _conferir_que_nada_foi_decidido(evento, "Festa de fim de ano")


@pytest.mark.django_db(transaction=True)
def test_aprovar_enquanto_a_edicao_do_evento_ainda_nao_terminou() -> None:
    proponente, aprovador = diretor("prop", "eventos.propor"), diretor("resp", "eventos.aprovar")
    categoria, _ = CategoriaDeEvento.objects.get_or_create(nome="Jogo")
    evento = eventos.propor(
        proponente.id,
        titulo="Amistoso",
        descricao="",
        inicio=daqui_a(),
        local="Campo",
        categoria_id=categoria.id,
        envolve_custo=False,
    )
    admin = apoio.criar_admin("admin.versao")
    motivo = apoio.cliente_de(admin).post(
        "/api/v1/aprovacoes/motivos/",
        {"tipo_de_decisao": "solicitacao.aprovar", "texto": "Motivo da corrida"},
        format="json",
    )
    assert motivo.status_code == 201, motivo.content
    respostas: list[Any] = []

    def aprovar() -> None:
        try:
            respostas.append(
                decidir(
                    aprovador,
                    evento.id_da_solicitacao_do_evento,
                    "aprovar",
                    versao=1,
                    motivo_id=motivo.json()["id"],
                )
            )
        finally:
            connection.close()

    thread = threading.Thread(target=aprovar)
    with transaction.atomic():
        _editar(proponente, evento, "Festa de fim de ano")
        thread.start()
        apoio.esperar_quem_esta_na_minha_trava()
    thread.join(timeout=_ESPERA)

    assert [r.json()["error"]["code"] for r in respostas] == ["VERSAO_DESATUALIZADA"]
    _conferir_que_nada_foi_decidido(evento, "Festa de fim de ano")
