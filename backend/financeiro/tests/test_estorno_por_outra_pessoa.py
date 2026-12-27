"""Quem pediu o gasto ou registrou a entrada não a estorna, nem sendo admin (RN-012, RF-083)."""

import uuid
from typing import Any

import pytest
from django.utils import timezone

from acesso.services import usuarios
from financeiro import tipos
from financeiro.domain.autorizacao import (
    PERM_FINANCEIRO_ESTORNAR,
    FatosEntrada,
    FatosSaida,
    acoes_entrada_disponiveis,
    acoes_saida_disponiveis,
    avaliar_entrada,
    avaliar_saida,
)
from financeiro.domain.transicoes import ComandoEntrada, ComandoSaida, SituacaoEntrada, SituacaoSaida
from financeiro.models import Entrada, Estorno, Saida
from financeiro.services import entradas, estornos
from financeiro.tests.apoio_concorrencia import admin_e_cliente, ao_mesmo_tempo
from financeiro.tests.apoio_lancamentos import Livro
from financeiro.tests.conftest import (
    BASE_FIN,
    client,
    conceder_permissoes,
    erro,
    garantir_categoria,
    garantir_motivo,
    novo_diretor,
)
from kernel.dinheiro import Dinheiro
from kernel.errors import BusinessError
from tests.apoio import conceder

NINGUEM_MAIS = "Hoje ninguém mais pode estornar"

# Domínio ------------------------------------------------------------------------------------------------


def _fatos_da_saida(ator: uuid.UUID, solicitante: uuid.UUID, *, admin: bool) -> FatosSaida:
    return FatosSaida(
        ator_id=ator,
        ator_admin=admin,
        ator_le_gestao=True,
        permissoes_ator=frozenset({PERM_FINANCEIRO_ESTORNAR}),
        solicitante_id=solicitante,
        situacao=SituacaoSaida.LIQUIDADA,
    )


def _fatos_da_entrada(
    ator: uuid.UUID, *, registrou: uuid.UUID, pediu: uuid.UUID | None = None, admin: bool
) -> FatosEntrada:
    return FatosEntrada(
        ator_id=ator,
        ator_admin=admin,
        tem_permissao_validar=True,
        registrada_por_id=registrou,
        situacao=SituacaoEntrada.VALIDADA,
        tem_permissao_estornar=True,
        solicitante_da_saida_id=pediu,
    )


@pytest.mark.parametrize("admin", [False, True])
def test_dominio_quem_pediu_o_gasto_nao_estorna_a_saida(admin: bool) -> None:
    quem_pediu, outra = uuid.uuid4(), uuid.uuid4()

    dele = _fatos_da_saida(quem_pediu, quem_pediu, admin=admin)
    decisao = avaliar_saida(ComandoSaida.ESTORNAR, dele)
    assert (decisao.pode, decisao.codigo_erro) == (False, "SOLICITANTE_NAO_ESTORNA")
    assert acoes_saida_disponiveis(dele) == []
    assert acoes_saida_disponiveis(_fatos_da_saida(outra, quem_pediu, admin=admin)) == ["estornar"]


@pytest.mark.parametrize("admin", [False, True])
def test_dominio_quem_registrou_ou_pediu_o_gasto_nao_estorna_a_entrada(admin: bool) -> None:
    registrou, pediu, outra = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()

    def fatos(ator: uuid.UUID) -> FatosEntrada:
        return _fatos_da_entrada(ator, registrou=registrou, pediu=pediu, admin=admin)

    codigos = [avaliar_entrada(ComandoEntrada.ESTORNAR, fatos(a)).codigo_erro for a in (registrou, pediu)]
    assert codigos == ["REGISTRADOR_NAO_ESTORNA", "SOLICITANTE_NAO_ESTORNA"]
    assert acoes_entrada_disponiveis(fatos(registrou)) == []
    assert acoes_entrada_disponiveis(fatos(pediu)) == []
    assert acoes_entrada_disponiveis(fatos(outra)) == ["estornar"]


# Serviço e API ------------------------------------------------------------------------------------------


def _estornar(usuario: Any, livro: Livro, alvo: str, alvo_id: uuid.UUID) -> Any:
    return client(usuario).post(
        f"{BASE_FIN}{alvo}/{alvo_id}/estornar/",
        {"motivo_id": str(livro.m_est), "justificativa": "Lançado em dobro"},
        format="json",
    )


def _acoes(usuario: Any, alvo: str, alvo_id: uuid.UUID) -> list[str]:
    acoes: list[str] = client(usuario).get(f"{BASE_FIN}{alvo}/{alvo_id}/").json()["acoes"]
    return acoes


def _promover(livro: Livro, usuario: Any) -> None:
    usuarios.tornar_admin(ator=livro.admin, usuario_id=usuario.id)
    usuario.refresh_from_db()


@pytest.mark.django_db
@pytest.mark.parametrize("admin", [False, True])
def test_quem_pediu_o_gasto_nao_estorna_a_propria_saida(admin: bool) -> None:
    livro = Livro()
    conceder(livro.solicitante, PERM_FINANCEIRO_ESTORNAR)
    if admin:
        _promover(livro, livro.solicitante)
    saida = livro.saida_liquidada("300.00")

    assert "estornar" not in _acoes(livro.solicitante, "saidas", saida.id)
    recusa = _estornar(livro.solicitante, livro, "saidas", saida.id)
    assert erro(recusa) == (403, "SOLICITANTE_NAO_ESTORNA")
    assert NINGUEM_MAIS not in recusa.json()["error"]["message"]
    assert Saida.objects.get(pk=saida.id).situacao == "LIQUIDADA"
    assert not Estorno.objects.exists()

    assert _acoes(livro.estornador, "saidas", saida.id) == ["estornar"]
    assert _estornar(livro.estornador, livro, "saidas", saida.id).status_code == 201


@pytest.mark.django_db
@pytest.mark.parametrize("admin", [False, True])
def test_quem_registrou_a_entrada_nao_a_estorna(admin: bool) -> None:
    livro = Livro()
    conceder(livro.fin, PERM_FINANCEIRO_ESTORNAR)
    if admin:
        _promover(livro, livro.fin)
    entrada = livro.entrada_validada("500.00")

    assert _acoes(livro.fin, "entradas", entrada.id) == []
    recusa = _estornar(livro.fin, livro, "entradas", entrada.id)
    assert erro(recusa) == (403, "REGISTRADOR_NAO_ESTORNA")
    lista = client(livro.fin).get(f"{BASE_FIN}entradas/").json()["itens"]
    assert [item["acoes"] for item in lista] == [[]]
    assert Entrada.objects.get(pk=entrada.id).situacao == "VALIDADA"
    assert not Estorno.objects.exists()

    assert _acoes(livro.estornador, "entradas", entrada.id) == ["estornar"]
    assert _estornar(livro.estornador, livro, "entradas", entrada.id).status_code == 201


@pytest.mark.django_db
@pytest.mark.parametrize("admin", [False, True])
def test_a_sobra_devolvida_por_outra_pessoa_nao_e_estornada_por_nenhuma_das_duas(admin: bool) -> None:
    """A pessoa foi desativada, outra devolveu a sobra por ela, e ela voltou podendo estornar."""
    livro = Livro()
    quem_pediu = livro.solicitante
    for pessoa in (quem_pediu, livro.fin):
        conceder(pessoa, PERM_FINANCEIRO_ESTORNAR)
    saida = livro.saida("100.00")
    livro.enviar(saida, "100.00")
    usuarios.desativar(ator=livro.admin, usuario_id=quem_pediu.id)
    devolvida = livro.c_fin.post(
        f"{BASE_FIN}saidas/{saida.id}/devolucoes/",
        {"valor": "20.00", "evidencia_texto": "Em mãos"},
        format="json",
    )
    assert devolvida.status_code == 201, devolvida.content
    usuarios.reativar(ator=livro.admin, usuario_id=quem_pediu.id)
    quem_pediu.refresh_from_db()
    devolucao = Entrada.objects.get()
    entradas.validar(livro.validador.id, devolucao.id, motivo_id=livro.m_val_e)
    if admin:
        for pessoa in (quem_pediu, livro.fin):
            _promover(livro, pessoa)

    casos = [(livro.fin, "REGISTRADOR_NAO_ESTORNA"), (quem_pediu, "SOLICITANTE_NAO_ESTORNA")]
    for pessoa, codigo in casos:
        assert _acoes(pessoa, "entradas", devolucao.id) == []
        assert erro(_estornar(pessoa, livro, "entradas", devolucao.id)) == (403, codigo)
    assert not Estorno.objects.exists()

    assert _estornar(livro.estornador, livro, "entradas", devolucao.id).status_code == 201


@pytest.mark.django_db
def test_sem_a_permissao_a_recusa_continua_a_de_antes() -> None:
    livro = Livro()
    entrada = livro.entrada_validada()
    saida = livro.saida_liquidada()

    for pessoa, alvo, alvo_id in (
        (livro.fin, "entradas", entrada.id),
        (livro.solicitante, "saidas", saida.id),
    ):
        assert erro(_estornar(pessoa, livro, alvo, alvo_id)) == (403, "PERMISSION_DENIED")


# Ninguém mais pode --------------------------------------------------------------------------------------


@pytest.mark.django_db
def test_o_unico_com_a_permissao_e_orientado_a_dar_a_outra_pessoa() -> None:
    livro = Livro()
    usuarios.desativar(ator=livro.admin, usuario_id=livro.estornador.id)
    livro.solicitante = livro.admin
    saida = livro.saida_liquidada("300.00")

    recusa = _estornar(livro.admin, livro, "saidas", saida.id)

    assert erro(recusa) == (403, "SOLICITANTE_NAO_ESTORNA")
    assert recusa.json()["error"]["message"] == (
        "Quem pediu o gasto não pode estornar a própria saída. Hoje ninguém mais pode estornar: "
        "um administrador precisa dar a permissão “Estornar lançamentos” a outra pessoa."
    )

    # Quem tem a permissão sem ter cargo não lê a gestão, e por isso não estorna: ainda não há outra pessoa.
    outra = novo_diretor("outra")
    conceder(outra, PERM_FINANCEIRO_ESTORNAR)
    recusa = _estornar(livro.admin, livro, "saidas", saida.id)
    assert NINGUEM_MAIS in recusa.json()["error"]["message"]

    conceder_permissoes(outra)
    recusa = _estornar(livro.admin, livro, "saidas", saida.id)
    assert recusa.json()["error"]["message"] == "Quem pediu o gasto não pode estornar a própria saída."
    assert _estornar(outra, livro, "saidas", saida.id).status_code == 201


@pytest.mark.django_db
def test_quem_pediu_o_gasto_nao_conta_como_outra_pessoa_na_devolucao() -> None:
    """Só o admin, que registrou a devolução, e quem pediu o gasto têm a permissão: nenhum dos dois pode."""
    livro = Livro()
    usuarios.desativar(ator=livro.admin, usuario_id=livro.estornador.id)
    conceder(livro.solicitante, PERM_FINANCEIRO_ESTORNAR)
    saida = livro.saida("100.00")
    livro.enviar(saida, "100.00")
    devolucao = livro.devolver(saida, "20.00")
    Entrada.objects.filter(pk=devolucao.pk).update(registrada_por_id=livro.admin.id)

    for pessoa in (livro.admin, livro.solicitante):
        recusa = _estornar(pessoa, livro, "entradas", devolucao.id)
        assert recusa.status_code == 403
        assert NINGUEM_MAIS in recusa.json()["error"]["message"]


# Ao mesmo tempo -----------------------------------------------------------------------------------------


@pytest.mark.django_db(transaction=True)
def test_quem_registrou_e_outra_pessoa_estornam_juntos_e_so_a_outra_consegue() -> None:
    admin, c_admin = admin_e_cliente()
    outra = novo_diretor("est")
    conceder_permissoes(outra, PERM_FINANCEIRO_ESTORNAR)
    validador = novo_diretor("val", admin=False)
    conceder_permissoes(validador, "entradas.validar")
    entrada = entradas.registrar(
        admin.id,
        categoria_id=uuid.UUID(garantir_categoria(c_admin)),
        valor=Dinheiro("80.00"),
        data=timezone.localdate(),
        origem="Rifa",
        evidencia_texto="Pix",
    )
    entrada_id = uuid.UUID(str(entrada["id"]))
    motivo_da_validacao = uuid.UUID(garantir_motivo(c_admin, tipos.DECISAO_ENTRADA_VALIDAR))
    entradas.validar(validador.id, entrada_id, motivo_id=motivo_da_validacao)
    motivo = uuid.UUID(garantir_motivo(c_admin, tipos.DECISAO_ESTORNAR))

    def estornar(ator_id: uuid.UUID) -> None:
        estornos.estornar_entrada(ator_id, entrada_id, motivo_id=motivo, justificativa="Pix não caiu")

    resultados = ao_mesmo_tempo(lambda: estornar(admin.id), lambda: estornar(outra.id))

    assert resultados == ("REGISTRADOR_NAO_ESTORNA", "sucesso")
    assert [e.registrado_por_id for e in Estorno.objects.all()] == [outra.id]
    with pytest.raises(BusinessError) as repetido:
        estornar(outra.id)
    assert repetido.value.code == "NAO_PODE_ESTORNAR"
