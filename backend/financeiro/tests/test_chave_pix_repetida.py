"""A mesma chave Pix não é cadastrada duas vezes (RN-031).

Vale o valor já normalizado, sem olhar o tipo. A recusa não grava nada, e nem a resposta nem o log repetem a
chave (RNF-13).
"""

import logging
from typing import Any

import pytest
from django.db import IntegrityError
from rest_framework.test import APIClient

from auditoria import public as auditoria
from financeiro.models import ChavePix
from financeiro.services import chaves_pix
from financeiro.tests.apoio_concorrencia import Tarefa, admin_e_cliente, cruzar
from financeiro.tests.conftest import BASE_FIN, client, garantir_chave_pix
from kernel.errors import BusinessError
from tests.apoio_idempotencia import enviar, nova_chave

CHAVES = f"{BASE_FIN}chaves-pix/"
CODIGO = "CHAVE_PIX_JA_CADASTRADA"
VALOR = "tesouraria@clube.example"
ATIVA = "Esta chave Pix já está cadastrada. Para usá-la como padrão, marque-a na lista."
DESATIVADA = (
    "Esta chave Pix já está cadastrada, mas desativada. Reative-a na lista em vez de cadastrar outra."
)


def _dados(chave: str = VALOR, *, tipo: str = "EMAIL", **extra: Any) -> dict[str, Any]:
    return {
        "tipo": tipo,
        "chave": chave,
        "nome_recebedor": "Clube Exemplo",
        "cidade": "Campinas",
        "padrao": False,
        **extra,
    }


def _cadastrar(cliente: APIClient, chave: str = VALOR, **extra: Any) -> str:
    resposta = cliente.post(CHAVES, _dados(chave, **extra), format="json")
    assert resposta.status_code == 201, resposta.content
    return str(resposta.json()["id"])


def _acao(cliente: APIClient, chave_id: str, acao: str, corpo: dict[str, Any] | None = None) -> Any:
    return cliente.post(f"{CHAVES}{chave_id}/{acao}/", corpo or {}, format="json")


def _fotografia() -> tuple[list[dict[str, Any]], int]:
    registros: list[dict[str, Any]] = [dict(r) for r in ChavePix.objects.order_by("id").values()]
    return registros, sum(len(auditoria.historico_do_item("chave_pix", r["id"])) for r in registros)


def _confere_recusa(resposta: Any, mensagem: str) -> None:
    assert resposta.status_code == 409, resposta.content
    assert resposta.json() == {"error": {"code": CODIGO, "message": mensagem, "details": None}}


@pytest.mark.django_db
class TestAtiva:
    @pytest.mark.parametrize("digitada", [VALOR, "  Tesouraria@CLUBE.example "])
    @pytest.mark.parametrize("padrao", [True, False])
    def test_cadastrar_de_novo_e_recusado_e_nao_muda_nada(
        self, client_admin: APIClient, digitada: str, padrao: bool
    ) -> None:
        garantir_chave_pix(client_admin, padrao=True)
        _cadastrar(client_admin)
        antes = _fotografia()

        resposta = client_admin.post(CHAVES, _dados(digitada, padrao=padrao), format="json")

        _confere_recusa(resposta, ATIVA)
        assert _fotografia() == antes

    def test_outro_tipo_com_o_mesmo_valor_e_recusado(self, client_admin: APIClient) -> None:
        # Só um dado antigo teria o tipo trocado: a comparação é pelo valor.
        chave_id = _cadastrar(client_admin)
        ChavePix.objects.filter(pk=chave_id).update(tipo="ALEATORIA")

        _confere_recusa(client_admin.post(CHAVES, _dados(), format="json"), ATIVA)

    def test_editar_para_o_valor_de_outra_e_recusado(self, client_admin: APIClient) -> None:
        _cadastrar(client_admin)
        outra = _cadastrar(client_admin, "outra@clube.example")
        antes = _fotografia()

        _confere_recusa(_acao(client_admin, outra, "editar", _dados(VALOR.upper())), ATIVA)

        assert _fotografia() == antes

    def test_reativar_uma_repetida_e_recusado(self, client_admin: APIClient) -> None:
        repetida = _cadastrar(client_admin)
        _acao(client_admin, repetida, "desativar")
        # Repetição que só existe em dado anterior à regra.
        ChavePix.objects.create(tipo="EMAIL", chave=VALOR, nome_recebedor="Clube", cidade="Campinas")
        antes = _fotografia()

        _confere_recusa(_acao(client_admin, repetida, "reativar"), ATIVA)

        assert _fotografia() == antes


@pytest.mark.django_db
class TestDesativada:
    def test_cadastrar_orienta_a_reativar(self, client_admin: APIClient) -> None:
        garantir_chave_pix(client_admin, padrao=True)
        _acao(client_admin, _cadastrar(client_admin), "desativar")
        antes = _fotografia()

        _confere_recusa(client_admin.post(CHAVES, _dados(padrao=True), format="json"), DESATIVADA)

        assert _fotografia() == antes

    def test_editar_para_o_valor_dela_orienta_a_reativar(self, client_admin: APIClient) -> None:
        _acao(client_admin, _cadastrar(client_admin), "desativar")
        outra = _cadastrar(client_admin, "outra@clube.example")
        antes = _fotografia()

        _confere_recusa(_acao(client_admin, outra, "editar", _dados()), DESATIVADA)

        assert _fotografia() == antes

    def test_reativar_a_que_existe_continua_aceito(self, client_admin: APIClient) -> None:
        chave_id = _cadastrar(client_admin)
        _acao(client_admin, chave_id, "desativar")

        assert _acao(client_admin, chave_id, "reativar").status_code == 200


@pytest.mark.django_db
@pytest.mark.parametrize("ativa", [True, False])
def test_editar_sem_trocar_o_valor_continua_aceito_mesmo_com_repetida_antiga(
    client_admin: APIClient, ativa: bool
) -> None:
    chave_id = _cadastrar(client_admin)
    if not ativa:
        _acao(client_admin, chave_id, "desativar")
    ChavePix.objects.create(
        tipo="EMAIL", chave=VALOR, nome_recebedor="Clube", cidade="Campinas", ativa=not ativa
    )

    resposta = _acao(client_admin, chave_id, "editar", _dados(" Tesouraria@clube.example", cidade="Santos"))

    assert resposta.status_code == 200, resposta.content
    assert resposta.json()["cidade"] == "Santos"


@pytest.mark.django_db
def test_nem_a_resposta_nem_o_log_repetem_a_chave(
    client_admin: APIClient, caplog: pytest.LogCaptureFixture
) -> None:
    _cadastrar(client_admin)
    caplog.clear()

    with caplog.at_level(logging.INFO):
        resposta = client_admin.post(CHAVES, _dados(), format="json")

    assert resposta.status_code == 409
    assert VALOR not in resposta.content.decode() + caplog.text


@pytest.mark.django_db
class TestComChaveDeEnvio:
    """A resposta se perdeu depois de A ser gravada como padrão (ADR-030)."""

    def test_reenviar_com_outra_chave_de_envio_e_recusado(self, client_admin: APIClient) -> None:
        corpo = _dados(padrao=True)
        assert enviar(client_admin, CHAVES, corpo, nova_chave()).status_code == 201
        outra = garantir_chave_pix(client_admin, padrao=False)
        assert _acao(client_admin, outra, "marcar-padrao").status_code == 200
        antes = _fotografia()

        reenvio = nova_chave()
        # A recusa não prende a chave de envio: repetir dá a mesma recusa.
        for _ in range(2):
            _confere_recusa(enviar(client_admin, CHAVES, corpo, reenvio), ATIVA)

        assert _fotografia() == antes
        assert str(ChavePix.objects.get(padrao=True).id) == outra

    def test_repetir_com_a_mesma_devolve_a_resposta_original(self, client_admin: APIClient) -> None:
        corpo, chave = _dados(padrao=True), nova_chave()
        original = enviar(client_admin, CHAVES, corpo, chave)
        antes = _fotografia()

        repetida = enviar(client_admin, CHAVES, corpo, chave)

        assert (repetida.status_code, repetida.json()) == (201, original.json())
        assert _fotografia() == antes


def _pedir(cliente: APIClient, rota: str, corpo: dict[str, Any]) -> Tarefa:
    def pedir() -> None:
        resposta = cliente.post(rota, corpo, format="json")
        if resposta.status_code >= 400:
            erro = resposta.json()["error"]
            assert VALOR not in resposta.content.decode()
            raise BusinessError(f"{resposta.status_code} {erro['code']} {erro['message']}", erro["message"])

    return pedir


@pytest.mark.django_db(transaction=True)
@pytest.mark.parametrize(
    ("primeira", "segunda"),
    [
        ("cadastrar", "cadastrar"),
        ("cadastrar_padrao", "cadastrar_padrao"),
        ("cadastrar", "editar"),
        ("editar", "cadastrar_padrao"),
        ("cadastrar", "reativar"),
    ],
)
@pytest.mark.parametrize("havia_padrao", [True, False])
def test_na_corrida_a_segunda_e_recusada_e_so_uma_fica_ativa(
    primeira: str, segunda: str, havia_padrao: bool
) -> None:
    admin, c_admin = admin_e_cliente()
    if havia_padrao:
        garantir_chave_pix(c_admin, padrao=True)
    outra = _cadastrar(c_admin, "outra@clube.example")
    rotas = {
        "cadastrar": (CHAVES, _dados()),
        "cadastrar_padrao": (CHAVES, _dados(padrao=True)),
        "editar": (f"{CHAVES}{outra}/editar/", _dados()),
    }
    if segunda == "reativar":
        # A desativada só vira repetida depois de a primeira conferir: sem isso, a primeira já seria recusada.
        inativa = _cadastrar(c_admin, "inativa@clube.example")
        _acao(c_admin, inativa, "desativar")
        rotas["reativar"] = (f"{CHAVES}{inativa}/reativar/", {})

    def pedir_a_segunda() -> None:
        if segunda == "reativar":
            ChavePix.objects.filter(pk=inativa).update(chave=VALOR)
        _pedir(client(admin), *rotas[segunda])()

    # A primeira para depois de gravar, com a transação aberta: a segunda não a vê e só o índice a barra.
    resultados = cruzar(
        _pedir(c_admin, *rotas[primeira]), pedir_a_segunda, modulo=auditoria, funcao="registrar"
    )

    assert resultados == ("sucesso", f"409 {CODIGO} {ATIVA}")
    assert ChavePix.objects.filter(chave=VALOR, ativa=True).count() == 1
    assert ChavePix.objects.filter(padrao=True).count() <= 1


@pytest.mark.django_db
def test_erro_de_outra_restricao_nao_vira_recusa_de_chave(
    client_admin: APIClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    chave = ChavePix(tipo="EMAIL", chave=VALOR, nome_recebedor="Clube", cidade="Campinas")

    def falhar(*args: Any, **kwargs: Any) -> None:
        raise IntegrityError("outra restrição")

    monkeypatch.setattr(ChavePix, "save", falhar)
    with pytest.raises(IntegrityError):
        chaves_pix._salvar(chave)
