import { FlatList, RefreshControl, StyleSheet, View } from 'react-native'

import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Texto } from '@/ui'

import { useDespublicados } from './consultas'
import { ItemDoComunicado } from './ItemDoComunicado'

// Os comunicados despublicados que o usuário pode ver, com o motivo (RF-137, RN-014): quem gerencia vê todos,
// os demais só os próprios, e a API decide. O toque abre o detalhe, onde "Republicar" vem pelo `acoes`.
export function ListaDeDespublicados() {
  const conectado = useConectado()
  const lista = useDespublicados()
  const itens = lista.data?.pages.flatMap((pagina) => pagina.itens) ?? []

  if (lista.isError && !lista.data) {
    return (
      <View style={estilos.lista}>
        <FalhaDaArea erro={lista.error} aoTentar={() => void lista.refetch()} />
      </View>
    )
  }

  return (
    <FlatList
      testID="despublicados-lista"
      data={itens}
      keyExtractor={(item) => item.id}
      contentContainerStyle={estilos.lista}
      refreshControl={
        <RefreshControl refreshing={lista.isRefetching} onRefresh={() => void lista.refetch()} />
      }
      ListHeaderComponent={
        lista.isFetchNextPageError ? <Texto variante="erro">{mensagemDoErro(lista.error)}</Texto> : undefined
      }
      ListEmptyComponent={lista.data ? <Texto>{TEXTOS.nenhumComunicadoDespublicado}</Texto> : undefined}
      ListFooterComponent={
        lista.hasNextPage ? (
          <Botao
            rotulo={TEXTOS.carregarMais}
            variante="secundario"
            aoTocar={() => void lista.fetchNextPage()}
            desabilitado={!conectado || lista.isFetchingNextPage}
            testID="despublicados-carregar-mais"
          />
        ) : undefined
      }
      renderItem={({ item }) => <ItemDoComunicado item={item} despublicado />}
    />
  )
}

const estilos = StyleSheet.create({ lista: { padding: 24, gap: 12 } })
