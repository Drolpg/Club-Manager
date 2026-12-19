import { TEXTOS } from '@/textos'
import { Botao } from '@/ui'

import type { PedidoDeRelatorio } from './consultas'

export function AbrirRelatorio({ pedido }: { pedido: PedidoDeRelatorio }) {
  return (
    <Botao
      rotulo={TEXTOS.relatorios.abrir}
      variante="secundario"
      aoTocar={() => undefined}
      testID={`abrir-${pedido.id}`}
    />
  )
}
