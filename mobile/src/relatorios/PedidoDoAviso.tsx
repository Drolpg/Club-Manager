import { View } from 'react-native'

import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { Secao, Texto } from '@/ui'

import { usePedido } from './consultas'
import { ItemDoPedido } from './ItemDoPedido'

// O pedido do aviso tem consulta própria: aparece mesmo fora da primeira página, e a recusa fica só aqui.
export function PedidoDoAviso({ id }: { id: string }) {
  const pedido = usePedido(id)
  const conectado = useConectado()
  if (!conectado && !pedido.data && !pedido.isError) return null
  return (
    <View testID="pedido-do-aviso">
      <Secao titulo={TEXTOS.relatorios.pedidoDoAviso}>
        {pedido.isLoading && <Texto variante="suave">{TEXTOS.carregando}</Texto>}
        {!pedido.data && pedido.isError && (
          <FalhaDaArea erro={pedido.error} aoTentar={() => void pedido.refetch()} />
        )}
        {pedido.data && <ItemDoPedido pedido={pedido.data} />}
      </Secao>
    </View>
  )
}
