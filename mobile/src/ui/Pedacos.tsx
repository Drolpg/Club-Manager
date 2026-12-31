import { StyleSheet, View } from 'react-native'

import { Texto } from './Texto'

// Textos curtos numa linha, separados por ponto, que quebram inteiros. O ponto vai com o de antes: com a
// letra grande, a linha de baixo não começa por ele (RNF-21).
export function Pedacos({ pedacos }: { pedacos: readonly string[] }) {
  return (
    <View style={estilos.linha}>
      {pedacos.map((pedaco, indice) => (
        <View key={indice} style={estilos.pedaco}>
          <Texto variante="suave" style={estilos.texto}>
            {pedaco}
          </Texto>
          {indice < pedacos.length - 1 && <Texto variante="suave">{' · '}</Texto>}
        </View>
      ))}
    </View>
  )
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', flexWrap: 'wrap' },
  pedaco: { flexDirection: 'row', alignItems: 'flex-end', flexShrink: 1, maxWidth: '100%' },
  texto: { flexShrink: 1 },
})
