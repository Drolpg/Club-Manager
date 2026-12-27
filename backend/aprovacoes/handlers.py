"""Como o motor reage a `acesso` (ADR-003): na mesma transação de quem pediu a mudança."""

from acesso import public as acesso
from aprovacoes import tipos
from aprovacoes.domain.transicoes import Situacao
from aprovacoes.erros import conta_com_pendencias
from aprovacoes.models import Solicitacao
from kernel import events


def ao_pedir_anonimizacao(evento: acesso.AnonimizacaoPedida) -> None:
    """Recusa enquanto houver pedido sem decisão: aprovado depois, viraria gasto em nome do marcador (RN-039).

    O tipo que só o módulo dono conduz é contado por ele, com o nome que a pessoa conhece.
    """
    do_modulo_dono = [t.codigo for t in tipos.listar_tipos() if t.so_pelo_modulo_dono]
    quantas = (
        Solicitacao.objects.filter(
            solicitante_id=evento.usuario_id, situacao__in=(Situacao.EM_ANALISE, Situacao.CONTESTADA)
        )
        .exclude(tipo__in=do_modulo_dono)
        .count()
    )
    if quantas:
        raise conta_com_pendencias(quantas)


def registrar() -> None:
    """Inscreve os tratadores no despachante em processo (ADR-003)."""
    events.subscribe(acesso.AnonimizacaoPedida, ao_pedir_anonimizacao)
