"""Adaptador do FCM HTTP v1, atrás do `ProvedorDePush` (ADR-024).

A autenticação usa a conta de serviço do clube, com o escopo do Firebase Messaging, pelo `google-auth`, que
já está na stack. A credencial e a sessão autorizada são criadas uma vez por processo e renovam o acesso
sozinhas.
Nada do pedido vai para o log: nem o token de push, nem o texto, nem a credencial.
"""

from typing import Any

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured

from notificacoes.provedor_de_push import FalhaPassageiraDoPush, PedidoDePush, TipoDeResultado

ESCOPO = "https://www.googleapis.com/auth/firebase.messaging"
_URL = "https://fcm.googleapis.com/v1/projects/{projeto}/messages:send"
_TEMPO_LIMITE = 10
# Um dia: o mesmo corte da varredura; o provedor não entrega um aviso mais velho que isso.
_VALIDADE = "86400s"
# O provedor avisa que o 400 também pode ser defeito do corpo; aqui o corpo é montado pelo sistema, com texto
# fixo e testado, então o 400 vale como token recusado, como o 404 de token não registrado.
_RECUSAM_O_TOKEN = {"UNREGISTERED", "INVALID_ARGUMENT", "SENDER_ID_MISMATCH"}

_sessoes: dict[str, Any] = {}


def _credencial(info: dict[str, Any], scopes: list[str]) -> Any:
    from google.oauth2 import service_account

    return service_account.Credentials.from_service_account_info(  # type: ignore[no-untyped-call]
        info, scopes=scopes
    )


def _sessao_autorizada(credencial: Any) -> Any:
    from google.auth.transport.requests import AuthorizedSession

    return AuthorizedSession(credencial)  # type: ignore[no-untyped-call]


def _sessao_do_processo(conta: dict[str, Any]) -> Any:
    chave = f"{conta['project_id']}:{conta['client_email']}"
    if chave not in _sessoes:
        _sessoes[chave] = _sessao_autorizada(_credencial(conta, [ESCOPO]))
    return _sessoes[chave]


def corpo_do_pedido(pedido: PedidoDePush) -> dict[str, Any]:
    return {
        "message": {
            "token": pedido.token_de_push,
            "notification": {"title": pedido.titulo, "body": pedido.texto},
            "data": {"notificacao_id": str(pedido.notificacao_id)},
            "android": {
                "priority": "high" if pedido.pede_acao else "normal",
                "ttl": _VALIDADE,
                "notification": {"channel_id": pedido.canal},
            },
        }
    }


def _codigo_do_erro(resposta: Any) -> str | None:
    try:
        detalhes = resposta.json()["error"].get("details", [])
    except ValueError, KeyError, TypeError, AttributeError:
        return None
    for detalhe in detalhes if isinstance(detalhes, list) else []:
        if isinstance(detalhe, dict) and detalhe.get("errorCode"):
            return str(detalhe["errorCode"])
    return None


def _resultado(resposta: Any) -> TipoDeResultado:
    status = int(resposta.status_code)
    if status == 200:
        return TipoDeResultado.ACEITO
    codigo = _codigo_do_erro(resposta)
    if codigo in _RECUSAM_O_TOKEN or (codigo is None and status in (400, 404)):
        return TipoDeResultado.TOKEN_RECUSADO
    raise FalhaPassageiraDoPush(f"HTTP {status} {codigo or 'sem código'}")


class ProvedorFcm:
    def __init__(self, conta: dict[str, Any] | None = None, sessao: Any = None) -> None:
        escolhida: dict[str, Any] | None = settings.FCM_CONTA_DE_SERVICO if conta is None else conta
        if escolhida is None:
            raise ImproperlyConfigured("O provedor de push precisa de FCM_CONTA_DE_SERVICO.")
        self.conta = escolhida
        self._sessao = sessao

    def enviar(self, pedido: PedidoDePush) -> TipoDeResultado:
        sessao = self._sessao or _sessao_do_processo(self.conta)
        url = _URL.format(projeto=self.conta["project_id"])
        try:
            resposta = sessao.post(url, json=corpo_do_pedido(pedido), timeout=_TEMPO_LIMITE)
        except Exception as erro:
            # Rede, tempo esgotado ou credencial que não renovou: o tipo do erro basta, sem a mensagem dele.
            raise FalhaPassageiraDoPush(type(erro).__name__) from erro
        return _resultado(resposta)
