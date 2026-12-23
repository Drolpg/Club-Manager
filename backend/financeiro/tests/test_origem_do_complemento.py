"""Só o complemento pedido pela saída declara `saida_origem_id` (RF-079).

Por qualquer outra entrada, o campo é recusado sem gravar nada: o pedido abriria uma saída nova, fora do
limite da diferença, e o mesmo excesso poderia ser pago duas vezes.
"""

import uuid
from typing import Any

import pytest

from aprovacoes import public as aprovacoes
from aprovacoes.models import Decisao, Solicitacao, Versao
from financeiro.models import Complemento, Saida
from financeiro.tests.cenario_de_complemento import Cenario
from financeiro.tests.conftest import BASE_APROV, BASE_FIN, erro
from kernel.models import ChaveDeIdempotencia

pytestmark = pytest.mark.django_db

_TIPO = "financeiro.gasto"


def _com_origem(cenario: Cenario, valor: str, origem: object | None = None) -> dict[str, Any]:
    return {**cenario.conteudo(valor), "saida_origem_id": str(origem or cenario.saida.id)}


def _pela_rota_generica(cenario: Cenario, conteudo: dict[str, Any], **extra: Any) -> Any:
    corpo = {"tipo": _TIPO, "conteudo": conteudo}
    return cenario.c_sol.post(f"{BASE_APROV}solicitacoes/", corpo, format="json", **extra)


def _gravado() -> tuple[int, ...]:
    modelos = (Solicitacao, Versao, Decisao, Complemento, Saida, ChaveDeIdempotencia)
    return tuple(modelo.objects.count() for modelo in modelos)


def _conferir_recusa(resposta: Any) -> None:
    assert erro(resposta) == (400, "VALIDATION_ERROR"), resposta.content
    assert list(resposta.json()["error"]["details"]) == ["saida_origem_id"]


def _gasto_comum(cenario: Cenario, *, decisao: str | None = None) -> uuid.UUID:
    pedido = cenario.c_sol.post(f"{BASE_FIN}gastos/", cenario.conteudo("60.00"), format="json")
    assert pedido.status_code == 201, pedido.content
    solicitacao_id = uuid.UUID(pedido.json()["id"])
    if decisao is not None:
        assert cenario.decidir(decisao, solicitacao_id).status_code == 200
    return solicitacao_id


def _antigo(cenario: Cenario, valor: str = "60.00") -> uuid.UUID:
    """Um pedido de antes da regra: declara a origem e não tem o registro `Complemento`."""
    return aprovacoes.enviar(
        tipo=_TIPO, conteudo=_com_origem(cenario, valor), solicitante_id=cenario.solicitante.id
    )


# --- criar por fora da saída ---


@pytest.mark.parametrize("valor", ["60.00", "500.00"])
def test_a_rota_generica_nao_cria_pedido_com_saida_de_origem(valor: str) -> None:
    cenario = Cenario()
    antes = _gravado()

    recusa = _pela_rota_generica(cenario, _com_origem(cenario, valor), HTTP_IDEMPOTENCY_KEY=str(uuid.uuid4()))

    _conferir_recusa(recusa)
    assert _gravado() == antes


def test_o_mesmo_excesso_nao_e_pago_duas_vezes() -> None:
    cenario = Cenario()
    comp = cenario.complemento("60.00", decisao="aprovar")

    _conferir_recusa(_pela_rota_generica(cenario, _com_origem(cenario, "60.00")))

    assert cenario.enviar(comp, "60.00").status_code == 201
    assert cenario.liquidar().status_code == 200
    assert Saida.objects.filter(solicitante_id=cenario.solicitante.id).count() == 1


@pytest.mark.parametrize("origem", [uuid.uuid7(), "não é um ID"])
def test_a_recusa_nao_diz_se_a_saida_existe(origem: object) -> None:
    cenario = Cenario()
    da_que_existe = _pela_rota_generica(cenario, _com_origem(cenario, "60.00"))
    da_outra = _pela_rota_generica(cenario, _com_origem(cenario, "60.00", origem))

    _conferir_recusa(da_outra)
    assert da_outra.json()["error"]["details"] == da_que_existe.json()["error"]["details"]


def test_criar_gasto_com_saida_de_origem_e_recusado() -> None:
    cenario = Cenario()
    antes = _gravado()

    _conferir_recusa(cenario.c_sol.post(f"{BASE_FIN}gastos/", _com_origem(cenario, "60.00"), format="json"))

    assert _gravado() == antes


@pytest.mark.parametrize("vazio", [None, ""])
def test_sem_saida_de_origem_o_gasto_comum_continua_aceito(vazio: str | None) -> None:
    cenario = Cenario()
    conteudo = {**cenario.conteudo("60.00"), "saida_origem_id": vazio}

    assert _pela_rota_generica(cenario, conteudo).status_code == 201
    assert cenario.c_sol.post(f"{BASE_FIN}gastos/", conteudo, format="json").status_code == 201


# --- mudar um gasto comum ---


@pytest.mark.parametrize(
    ("decisao", "comando", "extra"),
    [
        ("aprovar", "editar", {"justificativa": "Ajuste"}),
        ("contestar", "reenviar", {}),
        ("recusar", "reabrir", {"justificativa": "Ajuste"}),
    ],
)
def test_gasto_comum_nao_passa_a_declarar_a_origem(decisao: str, comando: str, extra: dict[str, str]) -> None:
    """Nem quando a saída tem um complemento de verdade: o que conta é o registro deste pedido."""
    cenario = Cenario()
    cenario.complemento("60.00")
    solicitacao_id = _gasto_comum(cenario, decisao=decisao)
    antes, situacao = _gravado(), aprovacoes.situacao_de(solicitacao_id)

    recusa = cenario.mandar(comando, solicitacao_id, conteudo=_com_origem(cenario, "60.00"), **extra)

    _conferir_recusa(recusa)
    assert (_gravado(), aprovacoes.situacao_de(solicitacao_id)) == (antes, situacao)


# --- o complemento de verdade ---


@pytest.mark.parametrize(
    ("decisao", "comando", "extra"),
    [
        ("aprovar", "editar", {"justificativa": "Ajuste"}),
        ("contestar", "reenviar", {}),
        ("recusar", "reabrir", {"justificativa": "Ajuste"}),
    ],
)
def test_o_complemento_muda_so_com_a_propria_saida(decisao: str, comando: str, extra: dict[str, str]) -> None:
    cenario = Cenario()
    outra = Saida.objects.get(solicitacao_id=_gasto_comum(cenario, decisao="aprovar"))
    comp = cenario.complemento("60.00", decisao=decisao)
    antes = _gravado()

    apontando_outra = _com_origem(cenario, "50.00", outra.id)
    _conferir_recusa(cenario.mandar(comando, comp.solicitacao_id, conteudo=apontando_outra, **extra))
    assert _gravado() == antes

    mudanca = cenario.mandar(comando, comp.solicitacao_id, conteudo=_com_origem(cenario, "50.00"), **extra)
    assert mudanca.status_code == 200, mudanca.content
    assert aprovacoes.obter_solicitacao(comp.solicitacao_id).conteudo["saida_origem_id"] == str(
        cenario.saida.id
    )
    assert cenario.decidir("aprovar", comp.solicitacao_id).status_code == 200
    assert cenario.enviar(comp, "50.00").status_code == 201
    assert not Saida.objects.filter(solicitacao_id=comp.solicitacao_id).exists()


def test_o_complemento_recusado_reabre_com_o_conteudo_que_ja_tinha() -> None:
    cenario = Cenario()
    comp = cenario.complemento("60.00", decisao="recusar")

    assert cenario.mandar("reabrir", comp.solicitacao_id, justificativa="De novo").status_code == 200


# --- pedidos de antes da regra ---


def test_pedido_antigo_com_origem_e_sem_complemento_nao_abre_saida() -> None:
    cenario = Cenario()
    solicitacao_id = _antigo(cenario)
    antes = _gravado()

    recusa = cenario.decidir("aprovar", solicitacao_id)

    assert erro(recusa) == (422, "COMPLEMENTO_ACIMA_DA_DIFERENCA")
    assert "não foi pedido pela saída" in recusa.json()["error"]["message"]
    assert _gravado() == antes
    assert aprovacoes.situacao_de(solicitacao_id) == aprovacoes.Situacao.EM_ANALISE


def test_pedido_antigo_sai_da_fila_e_so_volta_sem_a_origem() -> None:
    cenario = Cenario()
    solicitacao_id = _antigo(cenario)
    assert cenario.decidir("recusar", solicitacao_id).status_code == 200

    _conferir_recusa(cenario.mandar("reabrir", solicitacao_id, justificativa="De novo"))

    sem_origem = cenario.mandar(
        "reabrir", solicitacao_id, justificativa="Gasto comum", conteudo=cenario.conteudo("60.00")
    )
    assert sem_origem.status_code == 200, sem_origem.content
    assert cenario.decidir("aprovar", solicitacao_id).status_code == 200
    assert cenario.mandar("cancelar", _antigo(cenario), motivo="Desisti").status_code == 200
