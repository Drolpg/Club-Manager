import { StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'
import { Tela, Texto } from '@/ui'

// O detalhe de uma solicitação (RF-043).
export default function DetalheDaSolicitacao() {
  return (
    <Tela>
      <View style={estilos.topo}>
        <Texto variante="titulo" accessibilityRole="header">
          {TEXTOS.solicitacaoTitulo}
        </Texto>
      </View>
    </Tela>
  )
}

const estilos = StyleSheet.create({ topo: { paddingHorizontal: 24, paddingTop: 16 } })
