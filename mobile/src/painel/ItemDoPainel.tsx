import { Pressable, StyleSheet } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { ALVO_MINIMO, Texto } from '@/ui'

// Um item que abre o próprio detalhe. O título vem de pessoas: só texto, sem formatação.
export function ItemDoPainel({
  titulo,
  detalhe,
  aoTocar,
}: {
  titulo: string
  detalhe?: string
  aoTocar: () => void
}) {
  const { tema } = useMarca()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={detalhe ? `${titulo}, ${detalhe}` : titulo}
      onPress={aoTocar}
      style={[estilos.item, { borderColor: tema.borda }]}
    >
      <Texto variante="forte">{titulo}</Texto>
      {detalhe && <Texto variante="suave">{detalhe}</Texto>}
    </Pressable>
  )
}

const estilos = StyleSheet.create({
  item: {
    minHeight: ALVO_MINIMO,
    minWidth: ALVO_MINIMO,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    gap: 4,
  },
})
