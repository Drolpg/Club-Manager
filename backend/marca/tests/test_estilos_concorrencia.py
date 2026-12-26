"""Duas pessoas mexem nos estilos ao mesmo tempo: nunca três ativos, nem dois com o mesmo nome (RN-043)."""

import uuid
from collections.abc import Callable
from typing import Any

import pytest

from auditoria import public as auditoria
from kernel.errors import BusinessError
from marca.models import ConfiguracaoDeMarca, EstiloDoClube
from marca.services import configuracao, estilos
from tests import apoio
from tests.concorrencia import SUCESSO, cruzar

pytestmark = pytest.mark.django_db(transaction=True)

LIMITE = "LIMITE_DE_ESTILOS_ATIVOS"
NOME_EM_USO = "NOME_DE_ESTILO_EM_USO"

Comando = Callable[[], Any]


def _criar(ator: apoio.Usuario, nome: str) -> Comando:
    return lambda: estilos.criar_estilo(ator_id=ator.id, nome=nome, base="escuro", cor="#6D28D9")


def _reativar(ator: apoio.Usuario, estilo_id: uuid.UUID) -> Comando:
    return lambda: estilos.reativar_estilo(ator_id=ator.id, estilo_id=estilo_id)


def _desativado(ator: apoio.Usuario, nome: str) -> uuid.UUID:
    estilo_id: uuid.UUID = _criar(ator, nome)().id
    estilos.desativar_estilo(ator_id=ator.id, estilo_id=estilo_id)
    return estilo_id


def _ativos() -> list[str]:
    return list(
        EstiloDoClube.objects.filter(vaga__isnull=False).order_by("vaga").values_list("nome", flat=True)
    )


def test_criar_e_criar_na_ultima_vaga(admin: apoio.Usuario) -> None:
    _criar(admin, "Um")()

    assert cruzar(_criar(admin, "Dois"), _criar(admin, "Três")) == LIMITE

    assert _ativos() == ["Um", "Dois"]
    assert EstiloDoClube.objects.count() == 2


def test_criar_e_criar_com_duas_vagas_e_sem_marca_configurada(admin: apoio.Usuario) -> None:
    """A primeira escrita da instalação também cria a linha que serve de trava."""
    assert not ConfiguracaoDeMarca.objects.exists()

    assert cruzar(_criar(admin, "Um"), _criar(admin, "Dois")) == SUCESSO

    assert _ativos() == ["Um", "Dois"]
    assert ConfiguracaoDeMarca.objects.count() == 1


@pytest.mark.parametrize("cria_primeiro", [True, False])
def test_criar_e_reativar_na_ultima_vaga(admin: apoio.Usuario, cria_primeiro: bool) -> None:
    guardado = _desativado(admin, "Guardado")
    _criar(admin, "Um")()
    comandos = [_criar(admin, "Novo"), _reativar(admin, guardado)]
    if not cria_primeiro:
        comandos.reverse()

    assert cruzar(*comandos) == LIMITE

    assert _ativos() == ["Um", "Novo" if cria_primeiro else "Guardado"]


def test_reativar_e_reativar_na_ultima_vaga(admin: apoio.Usuario) -> None:
    guardados = [_desativado(admin, nome) for nome in ("Dois", "Três")]
    _criar(admin, "Um")()

    assert cruzar(*(_reativar(admin, guardado) for guardado in guardados)) == LIMITE

    assert _ativos() == ["Um", "Dois"]


def test_reativar_o_mesmo_duas_vezes_audita_uma(admin: apoio.Usuario) -> None:
    guardado = _desativado(admin, "Guardado")

    assert cruzar(_reativar(admin, guardado), _reativar(admin, guardado)) == SUCESSO

    acoes = [registro.acao for registro in auditoria.historico_do_item("marca.estilo", guardado)]
    assert acoes == ["ESTILO_CRIADO", "ESTILO_DESATIVADO", "ESTILO_REATIVADO"]


@pytest.mark.parametrize("desativa_primeiro", [True, False])
def test_desativar_e_criar_com_dois_ativos(admin: apoio.Usuario, desativa_primeiro: bool) -> None:
    """Vale quem entra primeiro: a criação só passa se a vaga já foi liberada."""
    primeiro = _criar(admin, "Um")()
    _criar(admin, "Dois")()

    def desativar() -> None:
        estilos.desativar_estilo(ator_id=admin.id, estilo_id=primeiro.id)

    if desativa_primeiro:
        assert cruzar(desativar, _criar(admin, "Três")) == SUCESSO
        assert _ativos() == ["Três", "Dois"]
        return

    segunda: list[str] = []

    def criar_recusado() -> None:
        with pytest.raises(BusinessError) as recusa:
            _criar(admin, "Três")()
        segunda.append(recusa.value.code)

    assert cruzar(criar_recusado, desativar) == SUCESSO
    assert segunda == [LIMITE]
    assert _ativos() == ["Dois"]


def test_o_mesmo_nome_ao_mesmo_tempo(admin: apoio.Usuario) -> None:
    assert cruzar(_criar(admin, "Copa"), _criar(admin, "COPA")) == NOME_EM_USO

    assert _ativos() == ["Copa"]


def test_renomear_e_criar_com_o_mesmo_nome(admin: apoio.Usuario) -> None:
    estilo = _criar(admin, "Um")()

    def renomear() -> None:
        estilos.editar_estilo(
            ator_id=admin.id, estilo_id=estilo.id, nome="Copa", base="escuro", cor="#6D28D9"
        )

    assert cruzar(renomear, _criar(admin, "copa")) == NOME_EM_USO

    assert _ativos() == ["Copa"]


def test_editar_e_editar_vale_a_ultima_e_a_auditoria_guarda_as_duas(admin: apoio.Usuario) -> None:
    estilo = _criar(admin, "Um")()

    def editar(nome: str, cor: str) -> Comando:
        return lambda: estilos.editar_estilo(
            ator_id=admin.id, estilo_id=estilo.id, nome=nome, base="escuro", cor=cor
        )

    assert cruzar(editar("Dois", "#0369A1"), editar("Três", "#1D4ED8")) == SUCESSO

    estilo.refresh_from_db()
    assert (estilo.nome, estilo.cor) == ("Três", "#1D4ED8")
    alteracoes = [r.dados for r in auditoria.historico_do_item("marca.estilo", estilo.id)[1:]]
    assert [(a["nome_anterior"], a["nome"]) for a in alteracoes] == [("Um", "Dois"), ("Dois", "Três")]
    assert [(a["cor_anterior"], a["cor"]) for a in alteracoes] == [
        ("#6D28D9", "#0369A1"),
        ("#0369A1", "#1D4ED8"),
    ]


@pytest.mark.parametrize("estilo_primeiro", [True, False])
def test_editar_o_estilo_e_salvar_as_cores_do_clube(admin: apoio.Usuario, estilo_primeiro: bool) -> None:
    estilo = _criar(admin, "Um")()

    def editar() -> None:
        estilos.editar_estilo(ator_id=admin.id, estilo_id=estilo.id, nome="Dois", base="claro", cor="#0369A1")

    def salvar_cores() -> None:
        configuracao.atualizar_configuracao(
            ator_id=admin.id,
            nome_do_clube="Clube Exemplo",
            cor_primaria="#11703A",
            cor_secundaria="#334155",
            cor_acento="#0369A1",
            tema_padrao="escuro",
        )

    comandos = (editar, salvar_cores) if estilo_primeiro else (salvar_cores, editar)
    assert cruzar(*comandos) == SUCESSO

    estilo.refresh_from_db()
    assert (estilo.nome, estilo.base, estilo.cor) == ("Dois", "claro", "#0369A1")
    config = ConfiguracaoDeMarca.objects.get()
    assert (config.nome_do_clube, config.cor_primaria) == ("Clube Exemplo", "#11703A")
