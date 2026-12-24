import { router } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native'

import { useProximaCobranca } from '@/painel/consultas'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { Botao, FalhaDaLista, ListaCarregando, ListaVazia, Texto } from '@/ui'

import { usePodeCriarCobranca, usePodeCriarLote } from './acoesGerais'
import {
  SEM_FILTROS_GESTAO,
  SEM_FILTROS_MINHAS,
  useCobrancas,
  useMinhasCobrancas,
  useTrocarFiltrosGestao,
  useTrocarFiltrosMinhas,
  type FiltrosCobrancasGestao,
  type FiltrosMinhasCobrancas,
} from './consultas'
import { DestaqueDaProxima } from './DestaqueDaProxima'
import { mensagemDoErroDaCobranca } from './erros'
import { FiltrosGestao, FiltrosMinhas } from './FiltrosDeCobrancas'
import { ItemDaCobranca } from './ItemDaCobranca'

// As cobranças do próprio usuário, com a próxima a vencer em destaque.
export function MinhasCobrancas() {
  const [filtros, definirFiltros] = useState<FiltrosMinhasCobrancas>(SEM_FILTROS_MINHAS)
  const lista = useMinhasCobrancas(filtros)
  const trocarFiltros = useTrocarFiltrosMinhas(filtros, definirFiltros)
  const proxima = useProximaCobranca()
  return (
    <ListaDeCobrancas
      lista={lista}
      aoAtualizar={proxima.atualizar}
      mostrarDevedor={false}
      testID="minhas-cobrancas-lista"
      testIDDeMais="minhas-cobrancas-carregar-mais"
    >
      {proxima.dados && <DestaqueDaProxima proxima={proxima.dados} />}
      <FiltrosMinhas filtros={filtros} aoMudar={trocarFiltros} />
    </ListaDeCobrancas>
  )
}

export function CobrancasGestao({
  filtrosIniciais = SEM_FILTROS_GESTAO,
}: {
  filtrosIniciais?: FiltrosCobrancasGestao
}) {
  const conectado = useConectado()
  const podeCriar = usePodeCriarCobranca()
  const podeCriarLote = usePodeCriarLote()
  const [filtros, definirFiltros] = useState<FiltrosCobrancasGestao>(filtrosIniciais)
  const lista = useCobrancas(filtros)
  const trocarFiltros = useTrocarFiltrosGestao(filtros, definirFiltros)
  return (
    <ListaDeCobrancas
      lista={lista}
      mostrarDevedor
      testID="cobrancas-gestao-lista"
      testIDDeMais="cobrancas-carregar-mais"
    >
      {podeCriar && (
        <Botao
          rotulo={TEXTOS.novaCobranca}
          aoTocar={() => router.push('/cobranca/nova')}
          desabilitado={!conectado}
          testID="cobrancas-nova"
        />
      )}
      {podeCriarLote && (
        <Botao
          rotulo={TEXTOS.cobrancaEmLote}
          variante="secundario"
          aoTocar={() => router.push('/cobranca/lote')}
          desabilitado={!conectado}
          testID="cobrancas-lote"
        />
      )}
      <FiltrosGestao filtros={filtros} aoMudar={trocarFiltros} />
    </ListaDeCobrancas>
  )
}

interface Props {
  lista: ReturnType<typeof useMinhasCobrancas> | ReturnType<typeof useCobrancas>
  /** O que mais se atualiza ao puxar a lista. */
  aoAtualizar?: () => void
  mostrarDevedor: boolean
  /** O que vem antes da lista e rola com ela. */
  children: ReactNode
  testID: string
  testIDDeMais: string
}

// Um cartão só com uma linha por cobrança, 20 por vez.
function ListaDeCobrancas({ lista, aoAtualizar, mostrarDevedor, children, testID, testIDDeMais }: Props) {
  const conectado = useConectado()
  const itens = lista.data?.pages.flatMap((pagina) => pagina.itens) ?? []
  const semNada = lista.data ? (
    <ListaVazia texto={TEXTOS.nenhumaCobranca} />
  ) : lista.isError ? (
    <FalhaDaLista mensagem={mensagemDoErroDaCobranca(lista.error)} aoTentar={() => void lista.refetch()} />
  ) : (
    <ListaCarregando />
  )
  return (
    <FlatList
      testID={testID}
      data={itens}
      keyExtractor={(item) => item.id}
      contentContainerStyle={estilos.lista}
      refreshControl={
        <RefreshControl
          refreshing={lista.isRefetching}
          onRefresh={() => {
            void lista.refetch()
            aoAtualizar?.()
          }}
        />
      }
      ListHeaderComponent={
        <View style={estilos.cabecalho}>
          {children}
          {lista.isFetchNextPageError && (
            <Texto variante="erro">{mensagemDoErroDaCobranca(lista.error)}</Texto>
          )}
        </View>
      }
      ListEmptyComponent={semNada}
      ListFooterComponent={
        lista.hasNextPage ? (
          <View style={estilos.mais}>
            <Botao
              rotulo={TEXTOS.carregarMais}
              variante="secundario"
              aoTocar={() => void lista.fetchNextPage()}
              desabilitado={!conectado || lista.isFetchingNextPage}
              testID={testIDDeMais}
            />
          </View>
        ) : undefined
      }
      renderItem={({ item, index }) => (
        <ItemDaCobranca
          item={item}
          mostrarDevedor={mostrarDevedor}
          primeira={index === 0}
          ultima={index === itens.length - 1}
        />
      )}
    />
  )
}

const estilos = StyleSheet.create({
  // Sem espaço entre os itens: eles são faixas do mesmo cartão.
  lista: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 24 },
  cabecalho: { gap: 14, marginBottom: 14 },
  mais: { marginTop: 14 },
})
