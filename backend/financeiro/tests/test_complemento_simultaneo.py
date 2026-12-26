"""Comandos simultâneos sobre o mesmo complemento: um ganha, e o banco nunca entra em impasse (RF-128).

Cada comando corre na própria conexão. O que se exige é o estado final coerente, qualquer que seja a ordem em
que o banco atende; um impasse aparece como "IMPASSE" e reprova o teste.
"""

import threading
from collections.abc import Callable
from typing import Any

import pytest
from django.db import DatabaseError, connection

from aprovacoes import public as aprovacoes
from financeiro.models import Complemento
from financeiro.services import saidas
from financeiro.tests.cenario_de_complemento import Cenario, pdf
from kernel.dinheiro import Dinheiro
from kernel.errors import BusinessError

pytestmark = pytest.mark.django_db(transaction=True)

_ESPERA = 30
_TIPO = "financeiro.gasto"


def _em_paralelo(*tarefas: Callable[[], Any]) -> list[str]:
    barreira = threading.Barrier(len(tarefas))
    resultados = ["não terminou"] * len(tarefas)

    def rodar(posicao: int, tarefa: Callable[[], Any]) -> None:
        try:
            barreira.wait(timeout=_ESPERA)
            tarefa()
            resultados[posicao] = "sucesso"
        except BusinessError as recusa:
            resultados[posicao] = recusa.code
        except DatabaseError:
            resultados[posicao] = "IMPASSE"
        finally:
            connection.close()

    threads = [threading.Thread(target=rodar, args=item) for item in enumerate(tarefas)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=_ESPERA)
    return resultados


def _enviar(cenario: Cenario, comp: Complemento) -> Any:
    return saidas.enviar_recurso(
        cenario.quem_envia.id,
        cenario.saida.id,
        valor=Dinheiro("30.00"),
        arquivo=pdf(),
        complemento_id=comp.id,
    )


def _cancelar(cenario: Cenario, comp: Complemento) -> None:
    aprovacoes.cancelar(comp.solicitacao_id, ator_id=cenario.solicitante.id, motivo="Desisti")


def _editar(cenario: Cenario, comp: Complemento) -> None:
    aprovacoes.nova_versao_pelo_dono(
        comp.solicitacao_id,
        tipo=_TIPO,
        ator_id=cenario.solicitante.id,
        conteudo=cenario.conteudo("20.00"),
        justificativa="Ajuste",
    )


@pytest.mark.parametrize(
    ("mudar", "recusa", "situacao"),
    [(_cancelar, "NAO_PODE_CANCELAR", "CANCELADO"), (_editar, "NAO_PODE_EDITAR", "EM_ANDAMENTO")],
)
def test_enviar_e_mudar_o_pedido_ao_mesmo_tempo_so_um_vale(
    mudar: Callable[[Cenario, Complemento], None], recusa: str, situacao: str
) -> None:
    cenario = Cenario()
    comp = cenario.complemento(decisao="aprovar")

    resultados = _em_paralelo(lambda: _enviar(cenario, comp), lambda: mudar(cenario, comp))

    comp.refresh_from_db()
    if resultados[0] == "sucesso":
        assert resultados == ["sucesso", recusa]
        assert comp.situacao == "APROVADO"
        assert aprovacoes.situacao_de(comp.solicitacao_id) == aprovacoes.Situacao.EM_EXECUCAO
    else:
        assert resultados == ["NAO_AGUARDA_ENVIO", "sucesso"]
        assert comp.situacao == situacao
        assert not cenario.saida.envios.filter(complemento=comp).exists()


def test_reabrir_e_pedir_outro_ao_mesmo_tempo_deixa_um_so_em_andamento() -> None:
    cenario = Cenario()
    recusado = cenario.complemento(decisao="recusar")

    resultados = _em_paralelo(
        lambda: _editar(cenario, recusado),
        lambda: saidas.pedir_complemento(
            cenario.solicitante.id, cenario.saida.id, itens=[{"descricao": "Diferença", "valor": "30.00"}]
        ),
    )

    assert sorted(resultados) == ["COMPLEMENTO_JA_EM_ANDAMENTO", "sucesso"]
    assert cenario.saida.complementos.filter(situacao="EM_ANDAMENTO").count() == 1


def _liquidar(cenario: Cenario) -> Any:
    return saidas.liquidar(cenario.quem_liquida.id, cenario.saida.id, justificativa="Sem reembolso")


@pytest.mark.parametrize("mudar", [_cancelar, _editar])
def test_liquidar_e_mudar_o_pedido_ainda_sem_envio_ao_mesmo_tempo(
    mudar: Callable[[Cenario, Complemento], None],
) -> None:
    """O pedido sempre muda; a saída só é liquidada se o complemento já tinha sido cancelado."""
    cenario = Cenario()
    comp = cenario.complemento(decisao="aprovar")

    resultados = _em_paralelo(lambda: _liquidar(cenario), lambda: mudar(cenario, comp))

    assert resultados[1] == "sucesso"
    comp.refresh_from_db()
    cenario.saida.refresh_from_db()
    if resultados[0] == "sucesso":
        assert (comp.situacao, cenario.saida.situacao) == ("CANCELADO", "LIQUIDADA")
    else:
        assert resultados[0] == "DIFERENCA_NAO_ACERTADA"
        assert cenario.saida.situacao == "EM_CONFERENCIA"
        assert comp.situacao == ("CANCELADO" if mudar is _cancelar else "EM_ANDAMENTO")


def test_liquidar_e_reabrir_um_recusado_ao_mesmo_tempo_so_um_vale() -> None:
    cenario = Cenario()
    recusado = cenario.complemento(decisao="recusar")

    resultados = _em_paralelo(lambda: _liquidar(cenario), lambda: _editar(cenario, recusado))

    recusado.refresh_from_db()
    if resultados[0] == "sucesso":
        assert resultados == ["sucesso", "NAO_ESTA_EM_CONFERENCIA"]
        assert recusado.situacao == "RECUSADO"
    else:
        assert resultados == ["DIFERENCA_NAO_ACERTADA", "sucesso"]
        assert recusado.situacao == "EM_ANDAMENTO"


@pytest.mark.parametrize(
    ("mudar", "recusa"), [(_cancelar, "NAO_PODE_CANCELAR"), (_editar, "NAO_PODE_EDITAR")]
)
def test_liquidar_e_mudar_o_pedido_ja_enviado_ao_mesmo_tempo(
    mudar: Callable[[Cenario, Complemento], None], recusa: str
) -> None:
    cenario = Cenario()
    comp = cenario.complemento(decisao="aprovar")
    _enviar(cenario, comp)

    resultados = _em_paralelo(lambda: _liquidar(cenario), lambda: mudar(cenario, comp))

    assert resultados == ["sucesso", recusa]
    assert aprovacoes.situacao_de(comp.solicitacao_id) == aprovacoes.Situacao.ENCERRADA
