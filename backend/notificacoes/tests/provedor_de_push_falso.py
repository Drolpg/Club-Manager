"""Fake da fronteira com o provedor de push: guarda os pedidos e devolve o que o teste programar."""

from typing import ClassVar

from notificacoes.provedor_de_push import PedidoDePush, TipoDeResultado


class ProvedorDePushFalso:
    """Devolve, em ordem, os resultados programados (ou levanta as exceções); depois, sempre `ACEITO`."""

    pedidos: ClassVar[list[PedidoDePush]] = []
    respostas: ClassVar[list[TipoDeResultado | Exception]] = []

    @classmethod
    def reiniciar(cls, *respostas: TipoDeResultado | Exception) -> None:
        cls.pedidos = []
        cls.respostas = list(respostas)

    def enviar(self, pedido: PedidoDePush) -> TipoDeResultado:
        type(self).pedidos.append(pedido)
        if not type(self).respostas:
            return TipoDeResultado.ACEITO
        resposta = type(self).respostas.pop(0)
        if isinstance(resposta, Exception):
            raise resposta
        return resposta
