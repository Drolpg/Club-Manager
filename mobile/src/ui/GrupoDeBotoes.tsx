import { Children, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

// Botões lado a lado enquanto cabem: com a letra grande, cada um desce inteiro para a linha de baixo.
export function GrupoDeBotoes({ children }: { children: ReactNode }) {
  const botoes = Children.toArray(children)
  if (botoes.length === 0) return null
  return (
    <View style={estilos.grupo}>
      {botoes.map((botao, indice) => (
        <View key={indice} style={estilos.botao}>
          {botao}
        </View>
      ))}
    </View>
  )
}

const estilos = StyleSheet.create({
  grupo: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  botao: { flexGrow: 1 },
})
