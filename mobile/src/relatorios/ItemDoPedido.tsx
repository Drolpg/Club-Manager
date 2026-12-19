import { StyleSheet, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'
import { Texto } from '@/ui'

import { BotaoDeAbrir } from './BotaoDeAbrir'
import { BotaoDePedirDeNovo } from './BotaoDePedirDeNovo'
import type { PedidoDeRelatorio } from './consultas'
import {
  textoDaSituacaoDoPedido,
  textoDoDisponivelAte,
  textoDoPedidoEm,
  textoDoPeriodo,
} from './rotulos'

// Os botões são os que a API informa em `acoes`; o app não decide quem baixa (ADR-026).
export function ItemDoPedido({ pedido }: { pedido: PedidoDeRelatorio }) {
  const { tema } = useMarca()
  const periodo = textoDoPeriodo(pedido.parametros)
  return (
    <View testID={`pedido-${pedido.id}`} style={[estilos.pedido, { borderColor: tema.borda }]}>
      <Texto variante="forte">
        {pedido.tipo_nome} · {pedido.formato}
      </Texto>
      <Texto>{textoDaSituacaoDoPedido(pedido.situacao)}</Texto>
      {periodo && <Texto>{periodo}</Texto>}
      <Texto variante="suave">{textoDoPedidoEm(pedido.pedido_em)}</Texto>
      {pedido.disponivel && pedido.expira_em && (
        <Texto variante="suave">{textoDoDisponivelAte(pedido.expira_em)}</Texto>
      )}
      {pedido.situacao === 'PRONTO' && !pedido.disponivel && (
        <Texto>{TEXTOS.relatorios.indisponivel}</Texto>
      )}
      <BotaoDeAbrir pedido={pedido} />
      <BotaoDePedirDeNovo pedido={pedido} />
    </View>
  )
}

const estilos = StyleSheet.create({ pedido: { gap: 4, borderBottomWidth: 1, paddingBottom: 12 } })
