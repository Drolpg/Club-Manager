import { useState } from 'react'
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native'

import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Texto } from '@/ui'

import {
  SEM_FILTROS_DE_DOCUMENTOS,
  useDocumentos,
  useTrocarFiltrosDeDocumentos,
  type FiltrosDeDocumentos as Filtros,
} from './consultas'
import { FiltrosDeDocumentos } from './FiltrosDeDocumentos'
import { ItemDoDocumento } from './ItemDoDocumento'

// Os documentos e as atas do clube, do mais novo para o mais antigo (RF-098, RF-099).
export function ListaDeDocumentos() {
  const conectado = useConectado()
  const [filtros, definirFiltros] = useState<Filtros>(SEM_FILTROS_DE_DOCUMENTOS)
  const lista = useDocumentos(filtros)
  const trocarFiltros = useTrocarFiltrosDeDocumentos(filtros, definirFiltros)
  const itens = lista.data?.pages.flatMap((pagina) => pagina.itens) ?? []
  const cabecalho = (
    <View style={estilos.cabecalho}>
      <FiltrosDeDocumentos filtros={filtros} aoMudar={trocarFiltros} />
      {lista.isFetchNextPageError && <Texto variante="erro">{mensagemDoErro(lista.error)}</Texto>}
    </View>
  )

  if (lista.isError && !lista.data) {
    return (
      <View style={estilos.lista}>
        {cabecalho}
        <FalhaDaArea erro={lista.error} aoTentar={() => void lista.refetch()} />
      </View>
    )
  }

  return (
    <FlatList
      testID="documentos-lista"
      data={itens}
      keyExtractor={(item) => item.id}
      contentContainerStyle={estilos.lista}
      refreshControl={
        <RefreshControl refreshing={lista.isRefetching} onRefresh={() => void lista.refetch()} />
      }
      ListHeaderComponent={cabecalho}
      ListEmptyComponent={lista.data ? <Texto>{TEXTOS.nenhumDocumento}</Texto> : undefined}
      ListFooterComponent={
        lista.hasNextPage ? (
          <Botao
            rotulo={TEXTOS.carregarMais}
            variante="secundario"
            aoTocar={() => void lista.fetchNextPage()}
            desabilitado={!conectado || lista.isFetchingNextPage}
            testID="documentos-carregar-mais"
          />
        ) : undefined
      }
      renderItem={({ item }) => <ItemDoDocumento item={item} />}
    />
  )
}

const estilos = StyleSheet.create({
  lista: { padding: 24, gap: 12 },
  cabecalho: { gap: 8, marginBottom: 4 },
})
