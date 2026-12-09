import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native'

import { usePodeCriarCobranca, usePodeCriarLote, useVeCobrancas } from '@/financeiro/acoesGerais'
import {
  SEM_FILTROS_GESTAO,
  SEM_FILTROS_MINHAS,
  useCobrancas,
  useMinhasCobrancas,
  useTrocarFiltrosGestao,
  useTrocarFiltrosMinhas,
  type FiltrosCobrancasGestao,
  type FiltrosMinhasCobrancas,
} from '@/financeiro/consultas'
import { mensagemDoErroDaCobranca } from '@/financeiro/erros'
import { FiltrosGestao, FiltrosMinhas } from '@/financeiro/FiltrosDeCobrancas'
import { ItemDaCobranca } from '@/financeiro/ItemDaCobranca'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { ALVO_MINIMO, Botao, Tela, Texto } from '@/ui'

type Opcao = 'minhas' | 'gestao'

export default function Financeiro() {
  const { tema } = useMarca()
  const veCobrancas = useVeCobrancas()
  const [opcao, definirOpcao] = useState<Opcao>('minhas')

  useEffect(() => {
    if (!veCobrancas && opcao === 'gestao') definirOpcao('minhas')
  }, [veCobrancas, opcao])

  const opcaoAtiva: Opcao = veCobrancas ? opcao : 'minhas'
  const opcoes: { valor: Opcao; rotulo: string }[] = [
    { valor: 'minhas', rotulo: TEXTOS.opcaoMinhasCobrancas },
    ...(veCobrancas ? [{ valor: 'gestao' as const, rotulo: TEXTOS.opcaoCobrancas }] : []),
  ]

  return (
    <Tela>
      <View style={estilos.topo}>
        <Texto variante="titulo" accessibilityRole="header">
          {TEXTOS.financeiroTitulo}
        </Texto>
        <View style={estilos.opcoes} accessibilityRole="tablist">
          {opcoes.map((item) => {
            const escolhida = item.valor === opcaoAtiva
            return (
              <Pressable
                key={item.valor}
                accessibilityRole="tab"
                accessibilityLabel={item.rotulo}
                accessibilityState={{ selected: escolhida }}
                onPress={() => definirOpcao(item.valor)}
                style={[
                  estilos.opcao,
                  { borderBottomColor: escolhida ? tema.marcaPrimaria : 'transparent' },
                ]}
                testID={`financeiro-opcao-${item.valor}`}
              >
                <Texto variante={escolhida ? 'forte' : 'suave'}>{item.rotulo}</Texto>
              </Pressable>
            )
          })}
        </View>
      </View>
      {opcaoAtiva === 'minhas' ? <MinhasCobrancas /> : <CobrancasGestao />}
    </Tela>
  )
}

function Falha({ erro, aoTentar }: { erro: unknown; aoTentar: () => void }) {
  const conectado = useConectado()
  return (
    <View style={estilos.conteudo}>
      <Texto variante="erro">{mensagemDoErroDaCobranca(erro)}</Texto>
      <Botao rotulo={TEXTOS.tentarDeNovo} aoTocar={aoTentar} desabilitado={!conectado} />
    </View>
  )
}

function MinhasCobrancas() {
  const conectado = useConectado()
  const [filtros, definirFiltros] = useState<FiltrosMinhasCobrancas>(SEM_FILTROS_MINHAS)
  const lista = useMinhasCobrancas(filtros)
  const trocarFiltros = useTrocarFiltrosMinhas(filtros, definirFiltros)
  const itens = lista.data?.pages.flatMap((pagina) => pagina.itens) ?? []
  const cabecalho = (
    <View style={estilos.cabecalho}>
      <FiltrosMinhas filtros={filtros} aoMudar={trocarFiltros} />
      {lista.isFetchNextPageError && (
        <Texto variante="erro">{mensagemDoErroDaCobranca(lista.error)}</Texto>
      )}
    </View>
  )

  if (lista.isError && !lista.data) {
    return (
      <View style={estilos.lista}>
        {cabecalho}
        <Falha erro={lista.error} aoTentar={() => void lista.refetch()} />
      </View>
    )
  }

  return (
    <FlatList
      testID="minhas-cobrancas-lista"
      data={itens}
      keyExtractor={(item) => item.id}
      contentContainerStyle={estilos.lista}
      refreshControl={
        <RefreshControl refreshing={lista.isRefetching} onRefresh={() => void lista.refetch()} />
      }
      ListHeaderComponent={cabecalho}
      ListEmptyComponent={lista.data ? <Texto>{TEXTOS.nenhumaCobranca}</Texto> : undefined}
      ListFooterComponent={
        lista.hasNextPage ? (
          <Botao
            rotulo={TEXTOS.carregarMais}
            variante="secundario"
            aoTocar={() => void lista.fetchNextPage()}
            desabilitado={!conectado || lista.isFetchingNextPage}
            testID="minhas-cobrancas-carregar-mais"
          />
        ) : undefined
      }
      renderItem={({ item }) => <ItemDaCobranca item={item} mostrarDevedor={false} />}
    />
  )
}

function CobrancasGestao() {
  const conectado = useConectado()
  const podeCriar = usePodeCriarCobranca()
  const podeCriarLote = usePodeCriarLote()
  const [filtros, definirFiltros] = useState<FiltrosCobrancasGestao>(SEM_FILTROS_GESTAO)
  const lista = useCobrancas(filtros)
  const trocarFiltros = useTrocarFiltrosGestao(filtros, definirFiltros)
  const itens = lista.data?.pages.flatMap((pagina) => pagina.itens) ?? []
  const cabecalho = (
    <View style={estilos.cabecalho}>
      {(podeCriar || podeCriarLote) && (
        <View style={estilos.acoesCriar}>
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
        </View>
      )}
      <FiltrosGestao filtros={filtros} aoMudar={trocarFiltros} />
      {lista.isFetchNextPageError && (
        <Texto variante="erro">{mensagemDoErroDaCobranca(lista.error)}</Texto>
      )}
    </View>
  )

  if (lista.isError && !lista.data) {
    return (
      <View style={estilos.lista}>
        {cabecalho}
        <Falha erro={lista.error} aoTentar={() => void lista.refetch()} />
      </View>
    )
  }

  return (
    <FlatList
      testID="cobrancas-gestao-lista"
      data={itens}
      keyExtractor={(item) => item.id}
      contentContainerStyle={estilos.lista}
      refreshControl={
        <RefreshControl refreshing={lista.isRefetching} onRefresh={() => void lista.refetch()} />
      }
      ListHeaderComponent={cabecalho}
      ListEmptyComponent={lista.data ? <Texto>{TEXTOS.nenhumaCobranca}</Texto> : undefined}
      ListFooterComponent={
        lista.hasNextPage ? (
          <Botao
            rotulo={TEXTOS.carregarMais}
            variante="secundario"
            aoTocar={() => void lista.fetchNextPage()}
            desabilitado={!conectado || lista.isFetchingNextPage}
            testID="cobrancas-carregar-mais"
          />
        ) : undefined
      }
      renderItem={({ item }) => <ItemDaCobranca item={item} mostrarDevedor />}
    />
  )
}

const estilos = StyleSheet.create({
  topo: { paddingHorizontal: 24, paddingTop: 16, gap: 12 },
  opcoes: { flexDirection: 'row', gap: 16 },
  opcao: {
    minHeight: ALVO_MINIMO,
    minWidth: ALVO_MINIMO,
    justifyContent: 'center',
    borderBottomWidth: 2,
  },
  conteudo: { padding: 24, gap: 12 },
  lista: { padding: 24, gap: 12 },
  cabecalho: { gap: 8, marginBottom: 4 },
  acoesCriar: { gap: 8 },
})
