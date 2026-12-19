import { useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native'

import { Filtros } from '@/aprovacoes/Filtros'
import { ItemDaLista } from '@/aprovacoes/ItemDaLista'
import {
  SEM_FILTROS,
  useFila,
  useSolicitacoes,
  useTrocarFiltros,
  type Filtros as Escolhas,
} from '@/aprovacoes/consultas'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { ALVO_MINIMO, Botao, Tela, Texto } from '@/ui'

type Opcao = 'pendencias' | 'todas'

const OPCOES: readonly { valor: Opcao; rotulo: string }[] = [
  { valor: 'pendencias', rotulo: TEXTOS.opcaoPendencias },
  { valor: 'todas', rotulo: TEXTOS.opcaoTodas },
]

export default function Aprovacoes() {
  const { tema } = useMarca()
  const [opcao, definirOpcao] = useState<Opcao>('pendencias')
  const cliente = useQueryClient()
  // O atalho do painel é lido uma vez; um valor fora das opções é ignorado.
  const { opcao: parametro } = useLocalSearchParams()
  const pedida = OPCOES.find((item) => item.valor === parametro)?.valor

  useEffect(() => {
    if (!pedida) return
    void cliente.invalidateQueries({ queryKey: ['aprovacoes', 'fila'] })
    definirOpcao(pedida)
    router.setParams({ opcao: undefined })
  }, [pedida, cliente])
  return (
    <Tela>
      <View style={estilos.topo}>
        <Texto variante="titulo" accessibilityRole="header">
          {TEXTOS.aprovacoesTitulo}
        </Texto>
        <View style={estilos.opcoes} accessibilityRole="tablist">
          {OPCOES.map((item) => {
            const escolhida = item.valor === opcao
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
                testID={`aprovacoes-opcao-${item.valor}`}
              >
                <Texto variante={escolhida ? 'forte' : 'suave'}>{item.rotulo}</Texto>
              </Pressable>
            )
          })}
        </View>
      </View>
      {opcao === 'pendencias' ? <Pendencias /> : <Todas />}
    </Tela>
  )
}

function Falha({ erro, aoTentar }: { erro: unknown; aoTentar: () => void }) {
  const conectado = useConectado()
  return (
    <View style={estilos.conteudo}>
      <Texto variante="erro">{mensagemDoErro(erro)}</Texto>
      <Botao rotulo={TEXTOS.tentarDeNovo} aoTocar={aoTentar} desabilitado={!conectado} />
    </View>
  )
}

// Só o que o usuário pode decidir agora, da que espera há mais tempo, inteira, como a API devolve (RF-044).
function Pendencias() {
  const fila = useFila()
  if (fila.isError && !fila.data) return <Falha erro={fila.error} aoTentar={() => void fila.refetch()} />
  if (!fila.data) return null
  return (
    <FlatList
      testID="aprovacoes-fila"
      data={fila.data}
      keyExtractor={(item) => item.id}
      contentContainerStyle={estilos.lista}
      refreshControl={<RefreshControl refreshing={fila.isRefetching} onRefresh={() => void fila.refetch()} />}
      ListHeaderComponent={<Texto variante="forte">{TEXTOS.emAnalise(fila.data.length)}</Texto>}
      ListEmptyComponent={<Texto>{TEXTOS.nadaParaDecidir}</Texto>}
      renderItem={({ item }) => <ItemDaLista item={item} emPendencias />}
    />
  )
}

// Todas, da mais recente para a mais antiga, 20 por vez, com filtros (RF-122).
function Todas() {
  const conectado = useConectado()
  const [filtros, definirFiltros] = useState<Escolhas>(SEM_FILTROS)
  const lista = useSolicitacoes(filtros)
  const trocarFiltros = useTrocarFiltros(filtros, definirFiltros)
  const itens = lista.data?.pages.flatMap((pagina) => pagina.itens) ?? []
  const cabecalho = (
    <View style={estilos.cabecalho}>
      <Filtros filtros={filtros} aoMudar={trocarFiltros} />
      {lista.isFetchNextPageError && <Texto variante="erro">{mensagemDoErro(lista.error)}</Texto>}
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
      testID="aprovacoes-lista"
      data={itens}
      keyExtractor={(item) => item.id}
      contentContainerStyle={estilos.lista}
      refreshControl={
        <RefreshControl refreshing={lista.isRefetching} onRefresh={() => void lista.refetch()} />
      }
      ListHeaderComponent={cabecalho}
      ListEmptyComponent={lista.data ? <Texto>{TEXTOS.nenhumaSolicitacao}</Texto> : undefined}
      ListFooterComponent={
        lista.hasNextPage ? (
          <Botao
            rotulo={TEXTOS.carregarMais}
            variante="secundario"
            aoTocar={() => void lista.fetchNextPage()}
            desabilitado={!conectado || lista.isFetchingNextPage}
            testID="aprovacoes-carregar-mais"
          />
        ) : undefined
      }
      renderItem={({ item }) => <ItemDaLista item={item} emPendencias={false} />}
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
})
