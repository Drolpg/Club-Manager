"""O adaptador do FCM HTTP v1: o corpo do pedido e a leitura de cada resposta (ADR-024).

Nenhum teste fala com o Google: a sessão autorizada é trocada por uma falsa, e a credencial nunca é criada a
partir de uma chave de verdade.
"""

import uuid
from typing import Any

import pytest

from notificacoes import fcm
from notificacoes.provedor_de_push import FalhaPassageiraDoPush, PedidoDePush, TipoDeResultado

CONTA = {
    "type": "service_account",
    "project_id": "clube-dev",
    "client_email": "push@clube-dev.iam.gserviceaccount.com",
    "private_key": "chave-de-teste-que-nao-assina-nada",
}
DESTINO = "fcm:destino-de-teste"
NOTIFICACAO = uuid.UUID("01890000-0000-7000-8000-000000000001")
URL = "https://fcm.googleapis.com/v1/projects/clube-dev/messages:send"


class RespostaFalsa:
    def __init__(self, status: int, corpo: Any = None) -> None:
        self.status_code = status
        self._corpo = corpo

    def json(self) -> Any:
        if self._corpo is None:
            raise ValueError("sem JSON")
        return self._corpo


class SessaoFalsa:
    def __init__(self, resposta: RespostaFalsa | Exception) -> None:
        self.resposta = resposta
        self.chamadas: list[tuple[str, Any, Any]] = []

    def post(self, url: str, *, json: Any, timeout: Any) -> RespostaFalsa:
        self.chamadas.append((url, json, timeout))
        if isinstance(self.resposta, Exception):
            raise self.resposta
        return self.resposta


def _pedido(*, pede_acao: bool = True) -> PedidoDePush:
    return PedidoDePush(
        token_de_push=DESTINO,
        titulo="Cobrança nova",
        texto="Você tem uma cobrança nova.",
        notificacao_id=NOTIFICACAO,
        canal="pedem_acao" if pede_acao else "informativos",
        pede_acao=pede_acao,
    )


def _erro(status: int, codigo: str | None) -> RespostaFalsa:
    detalhes = [{"@type": "type.googleapis.com/google.firebase.fcm.v1.FcmError", "errorCode": codigo}]
    return RespostaFalsa(
        status, {"error": {"code": status, "status": "X", "details": detalhes if codigo else []}}
    )


def _enviar(
    resposta: RespostaFalsa | Exception, pedido: PedidoDePush | None = None
) -> tuple[Any, SessaoFalsa]:
    sessao = SessaoFalsa(resposta)
    return fcm.ProvedorFcm(conta=CONTA, sessao=sessao).enviar(pedido or _pedido()), sessao


def test_o_corpo_do_pedido_leva_so_o_texto_o_canal_e_o_id() -> None:
    resultado, sessao = _enviar(RespostaFalsa(200, {"name": "projects/clube-dev/messages/1"}))

    assert resultado is TipoDeResultado.ACEITO
    assert sessao.chamadas == [
        (
            URL,
            {
                "message": {
                    "token": DESTINO,
                    "notification": {"title": "Cobrança nova", "body": "Você tem uma cobrança nova."},
                    "data": {"notificacao_id": str(NOTIFICACAO)},
                    "android": {
                        "priority": "high",
                        "ttl": "86400s",
                        "notification": {"channel_id": "pedem_acao"},
                    },
                }
            },
            10,
        )
    ]


def test_o_informativo_sai_com_prioridade_normal() -> None:
    _, sessao = _enviar(RespostaFalsa(200, {}), _pedido(pede_acao=False))

    android = sessao.chamadas[0][1]["message"]["android"]
    assert (android["priority"], android["notification"]["channel_id"]) == ("normal", "informativos")


@pytest.mark.parametrize(
    "resposta",
    [
        _erro(404, "UNREGISTERED"),
        _erro(400, "INVALID_ARGUMENT"),
        _erro(403, "SENDER_ID_MISMATCH"),
        RespostaFalsa(404),
        RespostaFalsa(400),
    ],
)
def test_token_que_o_provedor_recusa(resposta: RespostaFalsa) -> None:
    assert _enviar(resposta)[0] is TipoDeResultado.TOKEN_RECUSADO


@pytest.mark.parametrize(
    "resposta",
    [
        _erro(429, "QUOTA_EXCEEDED"),
        _erro(500, "INTERNAL"),
        _erro(503, "UNAVAILABLE"),
        _erro(401, "THIRD_PARTY_AUTH_ERROR"),
        _erro(403, None),
        RespostaFalsa(502),
        ConnectionError("rede fora"),
        TimeoutError("demorou"),
    ],
)
def test_falha_passageira_para_tentar_de_novo(resposta: RespostaFalsa | Exception) -> None:
    with pytest.raises(FalhaPassageiraDoPush) as erro:
        _enviar(resposta)

    assert DESTINO not in str(erro.value)


def test_a_credencial_pede_so_o_escopo_do_fcm_e_e_criada_uma_vez(monkeypatch: pytest.MonkeyPatch) -> None:
    pedidas: list[tuple[dict[str, Any], list[str]]] = []
    sessoes: list[SessaoFalsa] = []

    def credencial(info: dict[str, Any], scopes: list[str]) -> str:
        pedidas.append((info, scopes))
        return "credencial"

    def sessao_autorizada(credenciais: str) -> SessaoFalsa:
        sessoes.append(SessaoFalsa(RespostaFalsa(200, {})))
        return sessoes[-1]

    monkeypatch.setattr(fcm, "_credencial", credencial)
    monkeypatch.setattr(fcm, "_sessao_autorizada", sessao_autorizada)
    monkeypatch.setattr(fcm, "_sessoes", {})

    fcm.ProvedorFcm(conta=CONTA).enviar(_pedido())
    fcm.ProvedorFcm(conta=CONTA).enviar(_pedido())

    assert pedidas == [(CONTA, ["https://www.googleapis.com/auth/firebase.messaging"])]
    assert len(sessoes) == 1
    assert len(sessoes[0].chamadas) == 2


def test_nada_do_pedido_vai_para_o_log(caplog: pytest.LogCaptureFixture) -> None:
    with pytest.raises(FalhaPassageiraDoPush):
        _enviar(_erro(503, "UNAVAILABLE"))
    _enviar(RespostaFalsa(200, {}))

    registros = " ".join(r.getMessage() for r in caplog.records)
    for segredo in (DESTINO, CONTA["private_key"], "Cobrança nova"):
        assert segredo not in registros
