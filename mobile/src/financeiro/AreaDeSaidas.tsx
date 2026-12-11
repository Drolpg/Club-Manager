import { useState } from 'react'
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native'

import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Texto } from '@/ui'

import { SEM_FILTROS_SAIDAS, useSaidas, type FiltrosSaidas } from './consultasDeSaidas'
import { FalhaDaArea } from './FalhaDaArea'

// Área "Saídas" da aba Financeiro (RF-165): aparece só pelas ações gerais da API (ADR-026).
export function AreaDeSaidas() {
  const conectado = useConectado()
  const [filtros] = useState<FiltrosSaidas>(SEM_FILTROS_SAIDAS)
  const lista = useSaidas(filtros)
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
      testID="saidas-lista"
      data={itens}
      keyExtractor={(item) => item.id}
      contentContainerStyle={estilos.lista}
      refreshControl={
        <RefreshControl refreshing={lista.isRefetching} onRefresh={() => void lista.refetch()} />
      }
      ListHeaderComponent={
        lista.isFetchNextPageError ? <Texto variante="erro">{mensagemDoErro(lista.error)}</Texto> : undefined
      }
      ListEmptyComponent={lista.data ? <Texto>{TEXTOS.nenhumaSaida}</Texto> : undefined}
      ListFooterComponent={
        lista.hasNextPage ? (
          <Botao
            rotulo={TEXTOS.carregarMais}
            variante="secundario"
            aoTocar={() => void lista.fetchNextPage()}
            desabilitado={!conectado || lista.isFetchingNextPage}
            testID="saidas-carregar-mais"
          />
        ) : undefined
      }
      renderItem={({ item }) => <Texto>{item.descricao}</Texto>}
    />
  )
}

const estilos = StyleSheet.create({ lista: { padding: 24, gap: 12 } })
