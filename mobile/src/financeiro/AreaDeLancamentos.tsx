import { useState } from 'react'
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native'

import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Texto } from '@/ui'

import { SEM_FILTROS_LANCAMENTOS, useLancamentos, type FiltrosLancamentos } from './consultasDeSaidas'
import { FalhaDaArea } from './FalhaDaArea'

// Área "Lançamentos" da aba Financeiro (RF-104, RF-168): cobranças, entradas, saídas e estornos, com o valor e
// o sinal que a API manda.
export function AreaDeLancamentos() {
  const conectado = useConectado()
  const [filtros] = useState<FiltrosLancamentos>(SEM_FILTROS_LANCAMENTOS)
  const lista = useLancamentos(filtros)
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
      testID="lancamentos-lista"
      data={itens}
      keyExtractor={(item) => `${item.tipo}:${item.id}`}
      contentContainerStyle={estilos.lista}
      refreshControl={
        <RefreshControl refreshing={lista.isRefetching} onRefresh={() => void lista.refetch()} />
      }
      ListHeaderComponent={
        lista.isFetchNextPageError ? <Texto variante="erro">{mensagemDoErro(lista.error)}</Texto> : undefined
      }
      ListEmptyComponent={lista.data ? <Texto>{TEXTOS.nenhumLancamento}</Texto> : undefined}
      ListFooterComponent={
        lista.hasNextPage ? (
          <Botao
            rotulo={TEXTOS.carregarMais}
            variante="secundario"
            aoTocar={() => void lista.fetchNextPage()}
            desabilitado={!conectado || lista.isFetchingNextPage}
            testID="lancamentos-carregar-mais"
          />
        ) : undefined
      }
      renderItem={({ item }) => <Texto>{item.descricao}</Texto>}
    />
  )
}

const estilos = StyleSheet.create({ lista: { padding: 24, gap: 12 } })
