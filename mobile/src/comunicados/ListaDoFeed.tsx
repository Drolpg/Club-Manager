import { FlatList, RefreshControl, StyleSheet, View } from 'react-native'

import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Texto } from '@/ui'

import { useFeed } from './consultas'
import { ItemDoComunicado } from './ItemDoComunicado'

// O feed da diretoria: os fixados primeiro, só da primeira página, e os demais do mais novo para o mais
// antigo, de 20 em 20 com cursor (RF-096, RF-167, RN-014).
export function ListaDoFeed() {
  const conectado = useConectado()
  const lista = useFeed()
  const fixados = lista.data?.pages[0]?.fixados ?? []
  const demais = lista.data?.pages.flatMap((pagina) => pagina.itens) ?? []

  if (lista.isError && !lista.data) {
    return (
      <View style={estilos.lista}>
        <FalhaDaArea erro={lista.error} aoTentar={() => void lista.refetch()} />
      </View>
    )
  }

  const cabecalho =
    fixados.length > 0 || lista.isFetchNextPageError ? (
      <View style={estilos.cabecalho}>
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
        {lista.isFetchNextPageError && <Texto variante="erro">{mensagemDoErro(lista.error)}</Texto>}
      </View>
    ) : undefined

  return (
    <FlatList
      testID="feed-lista"
      data={demais}
      keyExtractor={(item) => item.id}
      contentContainerStyle={estilos.lista}
      refreshControl={
        <RefreshControl refreshing={lista.isRefetching} onRefresh={() => void lista.refetch()} />
      }
      ListHeaderComponent={cabecalho}
      ListEmptyComponent={
        lista.data && fixados.length === 0 ? <Texto>{TEXTOS.nenhumComunicadoPublicado}</Texto> : undefined
      }
      ListFooterComponent={
        lista.hasNextPage ? (
          <Botao
            rotulo={TEXTOS.carregarMais}
            variante="secundario"
            aoTocar={() => void lista.fetchNextPage()}
            desabilitado={!conectado || lista.isFetchingNextPage}
            testID="feed-carregar-mais"
          />
        ) : undefined
      }
      renderItem={({ item }) => <ItemDoComunicado item={item} />}
    />
  )
}

const estilos = StyleSheet.create({
  lista: { padding: 24, gap: 12 },
  cabecalho: { gap: 12 },
  fixados: { gap: 12 },
})
