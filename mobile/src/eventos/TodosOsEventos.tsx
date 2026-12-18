import { useState } from 'react'
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native'

import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Texto } from '@/ui'

import { SEM_FILTROS_EVENTOS, useEventos, useTrocarFiltrosEventos, type FiltrosEventos } from './consultas'
import { FiltrosDeEventos } from './FiltrosDeEventos'
import { ItemDoEvento } from './ItemDoEvento'

// Todos os eventos, em qualquer situação, do mais novo para o mais antigo (RF-090; RN-021).
export function TodosOsEventos() {
  const conectado = useConectado()
  const [filtros, definirFiltros] = useState<FiltrosEventos>(SEM_FILTROS_EVENTOS)
  const lista = useEventos(filtros)
  const trocarFiltros = useTrocarFiltrosEventos(filtros, definirFiltros)
  const itens = lista.data?.pages.flatMap((pagina) => pagina.itens) ?? []
  const cabecalho = (
    <View style={estilos.cabecalho}>
      <FiltrosDeEventos filtros={filtros} aoMudar={trocarFiltros} />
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
      testID="eventos-lista"
      data={itens}
      keyExtractor={(item) => item.id}
      contentContainerStyle={estilos.lista}
      refreshControl={
        <RefreshControl refreshing={lista.isRefetching} onRefresh={() => void lista.refetch()} />
      }
      ListHeaderComponent={cabecalho}
      ListEmptyComponent={lista.data ? <Texto>{TEXTOS.nenhumEventoEncontrado}</Texto> : undefined}
      ListFooterComponent={
        lista.hasNextPage ? (
          <Botao
            rotulo={TEXTOS.carregarMais}
            variante="secundario"
            aoTocar={() => void lista.fetchNextPage()}
            desabilitado={!conectado || lista.isFetchingNextPage}
            testID="eventos-carregar-mais"
          />
        ) : undefined
      }
      renderItem={({ item }) => <ItemDoEvento item={item} modo="lista" />}
    />
  )
}

const estilos = StyleSheet.create({
  lista: { padding: 24, gap: 12 },
  cabecalho: { gap: 8, marginBottom: 4 },
})
