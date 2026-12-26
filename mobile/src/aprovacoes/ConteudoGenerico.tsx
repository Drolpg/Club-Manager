import { StyleSheet, View } from 'react-native'

import { Texto } from '@/ui'

// O conteúdo de uma versão de forma genérica: cada chave com o valor, com listas e objetos aninhados, sempre
// como texto, como o site mostra.
export function ConteudoGenerico({ valor }: { valor: unknown }) {
  if (valor === null || valor === undefined || valor === '') return <Texto>—</Texto>
  if (Array.isArray(valor)) {
    return (
      <View style={estilos.bloco}>
        {valor.map((parte, posicao) => (
          // A lista vem pronta da API e não muda de ordem: a posição identifica cada parte.
          // oxlint-disable-next-line react/no-array-index-key
          <ConteudoGenerico key={posicao} valor={parte} />
        ))}
      </View>
    )
  }
  if (typeof valor === 'object') {
    return (
      <View style={estilos.bloco}>
        {Object.entries(valor).map(([chave, parte]) => (
          <View key={chave} style={estilos.par}>
            <Texto variante="suave">{chave}</Texto>
            <View style={estilos.recuo}>
              <ConteudoGenerico valor={parte} />
            </View>
          </View>
        ))}
      </View>
    )
  }
  return <Texto>{String(valor)}</Texto>
}

const estilos = StyleSheet.create({
  bloco: { gap: 4 },
  par: { gap: 2 },
  recuo: { paddingLeft: 12 },
})
