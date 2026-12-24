import { StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'
import { itensDasPaginas, ListaEmCartao, Texto } from '@/ui'

import { useFeed } from './consultas'
import { ItemDoComunicado } from './ItemDoComunicado'

// O feed da diretoria: os fixados primeiro, só da primeira página, e os demais do mais novo para o mais
// antigo, de 20 em 20 com cursor (RF-096, RF-167, RN-014).
export function ListaDoFeed() {
  const lista = useFeed()
  const fixados = lista.data?.pages[0]?.fixados ?? []
  return (
    <ListaEmCartao
      separados
      consulta={lista}
      itens={itensDasPaginas(lista.data)}
      chave={(item) => item.id}
      desenhar={(item) => <ItemDoComunicado item={item} />}
      vazio={fixados.length === 0 ? TEXTOS.nenhumComunicadoPublicado : undefined}
      testID="feed-lista"
      testIDDeMais="feed-carregar-mais"
    >
      {fixados.length > 0 && (
        <View style={estilos.fixados}>
          <Texto variante="subtitulo" accessibilityRole="header">
            {TEXTOS.fixados}
          </Texto>
          {fixados.map((item) => (
            <ItemDoComunicado key={item.id} item={item} />
          ))}
        </View>
      )}
    </ListaEmCartao>
  )
}

const estilos = StyleSheet.create({ fixados: { gap: 14 } })
