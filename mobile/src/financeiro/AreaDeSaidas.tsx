import { router } from 'expo-router'
import { useState } from 'react'
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native'

import { VisaoDoCaixa } from '@/aprovacoes/VisaoDoCaixa'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Texto } from '@/ui'

import { usePedeGasto } from './acoesGerais'
import {
  SEM_FILTROS_SAIDAS,
  useCaixaDaGestao,
  useSaidas,
  useTrocarFiltrosSaidas,
  type FiltrosSaidas,
} from './consultasDeSaidas'
import { FalhaDaArea } from './FalhaDaArea'
import { FiltrosDeSaidas } from './FiltrosDeSaidas'
import { ItemDaSaida } from './ItemDaSaida'

function Caixa({ caixa }: { caixa: ReturnType<typeof useCaixaDaGestao> }) {
  if (caixa.data) return <VisaoDoCaixa visao={caixa.data} />
  // Uma falha só do caixa não esconde a lista.
  if (caixa.isError) return <Texto variante="erro">{mensagemDoErro(caixa.error)}</Texto>
  return null
}

// Área "Saídas" da aba Financeiro (RF-165): aparece só pelas ações gerais da API (ADR-026).
export function AreaDeSaidas({
  filtrosIniciais = SEM_FILTROS_SAIDAS,
}: {
  filtrosIniciais?: FiltrosSaidas
}) {
  const conectado = useConectado()
  const pedeGasto = usePedeGasto()
  const [filtros, definirFiltros] = useState<FiltrosSaidas>(filtrosIniciais)
  const lista = useSaidas(filtros)
  const caixa = useCaixaDaGestao()
  const trocarFiltros = useTrocarFiltrosSaidas(filtros, definirFiltros)
  const itens = lista.data?.pages.flatMap((pagina) => pagina.itens) ?? []
  const cabecalho = (
    <View style={estilos.cabecalho}>
      <Caixa caixa={caixa} />
      <Botao
        rotulo={TEXTOS.estornosRegistrados}
        variante="secundario"
        aoTocar={() => router.push('/estornos')}
        testID="saidas-estornos"
      />
      {pedeGasto && (
        <Botao
          rotulo={TEXTOS.pedirGasto}
          variante="secundario"
          aoTocar={() => router.push('/gasto/novo')}
          testID="saidas-pedir-gasto"
        />
      )}
      <FiltrosDeSaidas filtros={filtros} aoMudar={trocarFiltros} />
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
      testID="saidas-lista"
      data={itens}
      keyExtractor={(item) => item.id}
      contentContainerStyle={estilos.lista}
      refreshControl={
        <RefreshControl
          refreshing={lista.isRefetching}
          onRefresh={() => {
            void lista.refetch()
            void caixa.refetch()
          }}
        />
      }
      ListHeaderComponent={cabecalho}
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
      renderItem={({ item }) => <ItemDaSaida item={item} />}
    />
  )
}

const estilos = StyleSheet.create({
  lista: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 24, gap: 12 },
  cabecalho: { gap: 8, marginBottom: 4 },
})
