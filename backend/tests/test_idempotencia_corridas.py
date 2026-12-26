"""Dois envios ao mesmo tempo, em duas transações reais (ADR-030).

O primeiro para dentro do serviço, com a transação aberta. O teste vê no banco que o segundo espera uma trava
e só então libera o primeiro: nenhuma ordem depende de tempo. Os limites só transformam um impasse em falha.
"""

import threading
import time
from collections.abc import Callable
from typing import Any
from unittest import mock

import pytest
from django.db import connection

from auditoria.models import RegistroDeAuditoria
from financeiro.models import Entrada
from financeiro.services import avisos
from financeiro.tests.conftest import client
from kernel.models import ChaveDeIdempotencia
from tests.apoio import Usuario
from tests.apoio_idempotencia import ENTRADAS, Cenario, enviar, nova_chave, rota_das_devolucoes

pytestmark = pytest.mark.django_db(transaction=True)

LIMITE = 30
TABELA_DA_CHAVE = "kernel_chavedeidempotencia"
TABELA_DA_SAIDA = "financeiro_saida"

Pedido = Callable[[], Any]


class _Envio(threading.Thread):
    """Um envio na própria conexão; a resposta, ou a falha, fica guardada para quem espera."""

    def __init__(self, pedir: Pedido) -> None:
        super().__init__(daemon=True)
        self._pedir = pedir
        self._resposta: Any = None
        self._falha: BaseException | None = None
        self.start()

    def run(self) -> None:
        try:
            self._resposta = self._pedir()
        except BaseException as falha:
            self._falha = falha
        finally:
            connection.close()

    def resposta(self) -> Any:
        self.join(timeout=LIMITE)
        assert not self.is_alive(), "o envio ficou preso"
        if self._falha is not None:
            raise self._falha
        return self._resposta


def _ver_alguem_esperando(tabela: str) -> None:
    fim = time.monotonic() + LIMITE
    while time.monotonic() < fim:
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() "
                "AND wait_event_type = 'Lock' AND query LIKE %s",
                [f'%"{tabela}"%'],
            )
            if cursor.fetchone() == (1,):
                return
    pytest.fail(f"ninguém ficou esperando uma trava em {tabela}")


def _cruzar(primeiro: Pedido, segundo: Pedido, *, espera_em: str, desfaz: bool = False) -> tuple[Any, Any]:
    """As respostas do primeiro, parado antes de confirmar, e do segundo, que chega nesse meio-tempo."""
    avisar = avisos.entrada_registrada
    parado, liberar = threading.Event(), threading.Event()

    def avisar_e_parar(entrada: Entrada) -> None:
        avisar(entrada)
        if parado.is_set():
            return
        parado.set()
        assert liberar.wait(timeout=LIMITE)
        if desfaz:
            raise RuntimeError("falha antes de confirmar")

    with mock.patch.object(avisos, "entrada_registrada", avisar_e_parar):
        envios = [_Envio(primeiro)]
        try:
            assert parado.wait(timeout=LIMITE), "o primeiro não chegou ao serviço"
            envios.append(_Envio(segundo))
            _ver_alguem_esperando(espera_em)
        finally:
            liberar.set()
            # Também na falha: um envio que sobra entra em impasse com a limpeza do banco e derruba outro.
            for envio in envios:
                envio.join(timeout=LIMITE)
        um, dois = envios
        return um.resposta(), dois.resposta()


def _pedido(usuario: Usuario, rota: str, corpo: dict[str, Any], chave: str) -> Pedido:
    cliente = client(usuario)
    return lambda: enviar(cliente, rota, corpo, chave)


def _registrar_duas_vezes(cenario: Cenario) -> tuple[Pedido, Pedido]:
    chave = nova_chave()
    um, dois = (_pedido(cenario.registrador, ENTRADAS, cenario.corpo(), chave) for _ in range(2))
    return um, dois


def test_o_segundo_espera_e_recebe_a_resposta_do_primeiro() -> None:
    primeira, segunda = _cruzar(*_registrar_duas_vezes(Cenario()), espera_em=TABELA_DA_CHAVE)

    assert (primeira.status_code, segunda.status_code) == (201, 201), segunda.content
    assert segunda.content == primeira.content
    assert Entrada.objects.count() == 1
    assert RegistroDeAuditoria.objects.filter(acao="ENTRADA_REGISTRADA").count() == 1
    assert ChaveDeIdempotencia.objects.count() == 1


def test_se_o_primeiro_e_desfeito_o_segundo_cria() -> None:
    primeira, segunda = _cruzar(*_registrar_duas_vezes(Cenario()), espera_em=TABELA_DA_CHAVE, desfaz=True)

    assert (primeira.status_code, segunda.status_code) == (500, 201), segunda.content
    assert str(Entrada.objects.get().id) == segunda.json()["id"]
    assert RegistroDeAuditoria.objects.filter(acao="ENTRADA_REGISTRADA").count() == 1
    assert ChaveDeIdempotencia.objects.get().corpo == segunda.content.decode()


@pytest.mark.parametrize(
    ("mesma_chave", "espera_em", "devolucoes"),
    [(True, TABELA_DA_CHAVE, 1), (False, TABELA_DA_SAIDA, 2)],
    ids=["mesma chave", "chaves diferentes"],
)
def test_devolver_a_sobra_da_mesma_saida_ao_mesmo_tempo_nao_da_impasse(
    mesma_chave: bool, espera_em: str, devolucoes: int
) -> None:
    """O serviço trava a saída. Quem espera pela chave não a segura; com outra chave, a espera é por ela."""
    cenario = Cenario()
    solicitante, saida_id = cenario.saida_com_sobra()
    rota, corpo = rota_das_devolucoes(saida_id), cenario.corpo_da_devolucao()
    chave = nova_chave()

    primeira, segunda = _cruzar(
        _pedido(solicitante, rota, corpo, chave),
        _pedido(solicitante, rota, corpo, chave if mesma_chave else nova_chave()),
        espera_em=espera_em,
    )

    assert (primeira.status_code, segunda.status_code) == (201, 201), segunda.content
    assert (primeira.json()["id"] == segunda.json()["id"]) is mesma_chave
    assert Entrada.objects.filter(saida_id=saida_id).count() == devolucoes
