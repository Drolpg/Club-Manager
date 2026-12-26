import { StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'
import { LinhaDeItem, Selo } from '@/ui'

import { BotaoDeAbrir } from './BotaoDeAbrir'
import { BotaoDePedirDeNovo } from './BotaoDePedirDeNovo'
import type { PedidoDeRelatorio } from './consultas'
import {
  textoDaSituacaoDoPedido,
  textoDoDisponivelAte,
  textoDoPedidoEm,
  textoDoPeriodo,
} from './rotulos'

const TOM_DA_SITUACAO = { PRONTO: 'ok', FALHOU: 'erro', EXPIRADO: 'neutro' } as const

// Os botões são os que a API informa em `acoes`; o app não decide quem baixa (ADR-026).
export function ItemDoPedido({ pedido }: { pedido: PedidoDeRelatorio }) {
  const situacao = textoDaSituacaoDoPedido(pedido.situacao)
  const detalhes = [
    textoDoPeriodo(pedido.parametros),
    textoDoPedidoEm(pedido.pedido_em),
    pedido.disponivel && pedido.expira_em && textoDoDisponivelAte(pedido.expira_em),
    pedido.situacao === 'PRONTO' && !pedido.disponivel && TEXTOS.relatorios.indisponivel,
  ].filter((texto): texto is string => Boolean(texto))
  return (
    <LinhaDeItem
      testID={`pedido-${pedido.id}`}
      icone="document-text-outline"
      titulo={`${pedido.tipo_nome} · ${pedido.formato}`}
      detalhe={detalhes}
      aoLado={
        <Selo
          texto={situacao}
          tom={TOM_DA_SITUACAO[pedido.situacao as keyof typeof TOM_DA_SITUACAO] ?? 'aviso'}
          rotulo={TEXTOS.seloDeSituacao(situacao)}
        />
      }
    >
      <View style={pedido.acoes.length > 0 && estilos.acoes}>
        <BotaoDeAbrir pedido={pedido} />
        <BotaoDePedirDeNovo pedido={pedido} />
      </View>
    </LinhaDeItem>
  )
}

const estilos = StyleSheet.create({ acoes: { paddingTop: 10, gap: 8 } })
