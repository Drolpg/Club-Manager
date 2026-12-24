import { useState } from 'react'
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native'

import { useConectado } from '@/rede/conexao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Texto } from '@/ui'

import {
  SEM_FILTROS_LANCAMENTOS,
  useLancamentos,
  useTrocarFiltrosLancamentos,
  type FiltrosLancamentos,
} from './consultasDeSaidas'
import { FalhaDaArea } from './FalhaDaArea'
import { FiltrosDeLancamentos } from './FiltrosDeLancamentos'
import { ItemDoLancamento } from './ItemDoLancamento'

// Área "Lançamentos" da aba Financeiro (RF-104, RF-168): cobranças, entradas, saídas e estornos, com o
// valor e o sinal que a API manda.
export function AreaDeLancamentos({
  filtrosIniciais = SEM_FILTROS_LANCAMENTOS,
}: {
  filtrosIniciais?: FiltrosLancamentos
}) {
  const conectado = useConectado()
  const [filtros, definirFiltros] = useState<FiltrosLancamentos>(filtrosIniciais)
  const lista = useLancamentos(filtros)
  const trocarFiltros = useTrocarFiltrosLancamentos(filtros, definirFiltros)
  const itens = lista.data?.pages.flatMap((pagina) => pagina.itens) ?? []
  const campos = errosPorCampo(lista.error)
  // A lista fica montada também no erro, para o painel de filtros continuar aberto com o erro do campo.
  const cabecalho = (
    <View style={estilos.cabecalho}>
      <FiltrosDeLancamentos
        filtros={filtros}
        aoMudar={trocarFiltros}
        errosDoPeriodo={{ de: campos.de, ate: campos.ate }}
      />
      {lista.isFetchNextPageError && <Texto variante="erro">{mensagemDoErro(lista.error)}</Texto>}
    </View>
  )

  return (
    <FlatList
      testID="lancamentos-lista"
      data={itens}
      keyExtractor={(item) => `${item.tipo}:${item.id}`}
      contentContainerStyle={estilos.lista}
      refreshControl={
        <RefreshControl refreshing={lista.isRefetching} onRefresh={() => void lista.refetch()} />
      }
      ListHeaderComponent={cabecalho}
      ListEmptyComponent={
        lista.isError && !lista.data ? (
          <FalhaDaArea erro={lista.error} aoTentar={() => void lista.refetch()} />
        ) : lista.data ? (
          <Texto>{TEXTOS.nenhumLancamento}</Texto>
        ) : undefined
      }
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
      renderItem={({ item }) => <ItemDoLancamento item={item} />}
    />
  )
}

const estilos = StyleSheet.create({
  lista: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 24, gap: 12 },
  cabecalho: { gap: 8, marginBottom: 4 },
})
