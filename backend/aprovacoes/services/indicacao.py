"""Se quem vai enviar um pedido precisa indicar aprovador e quem o motor aceitaria (RF-035; INV-SOL-10 e 15).

Os fatos são os mesmos que `solicitacoes.enviar` confere ao receber o pedido, para que os módulos donos e os
clientes não repitam a regra da auto-aprovação. Só leitura, sem auditoria.
"""

import uuid
from dataclasses import dataclass

from aprovacoes import tipos
from aprovacoes.domain.decisores import precisa_indicar_aprovador
from permissoes import public as permissoes


@dataclass(frozen=True)
class IndicacaoDeAprovador:
    exigida: bool
    # Vazia quando a indicação não é exigida.
    elegiveis: tuple[uuid.UUID, ...]


def indicacao_de_aprovador(ator_id: uuid.UUID, tipo: str) -> IndicacaoDeAprovador:
    """A indicação de aprovador para um pedido do tipo feito pelo ator.

    Elegíveis são quem pode aprovar o tipo, lê a gestão e não é o ator: o que o envio aceita, restrito a quem
    decidiria o tipo de qualquer forma. Tipo desconhecido é erro de quem chama.
    """
    definicao = tipos.obter_tipo(tipo)
    if definicao is None:
        raise ValueError(f"Tipo de solicitação desconhecido: {tipo}.")
    do_ator = permissoes.permissoes_de(ator_id)
    exigida = precisa_indicar_aprovador(
        definicao.permissao_de_aprovar in do_ator, tipos.AUTO_APROVAR in do_ator
    )
    if not exigida:
        return IndicacaoDeAprovador(exigida=False, elegiveis=())
    candidatos = permissoes.quem_pode(definicao.permissao_de_aprovar)
    elegiveis = sorted(
        (
            usuario_id
            for usuario_id in candidatos
            if usuario_id != ator_id and permissoes.le_gestao(usuario_id)
        ),
        key=str,
    )
    return IndicacaoDeAprovador(exigida=True, elegiveis=tuple(elegiveis))
