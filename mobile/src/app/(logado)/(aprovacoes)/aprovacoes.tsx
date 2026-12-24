import { useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native'

import { Filtros } from '@/aprovacoes/Filtros'
import { ItemDaLista } from '@/aprovacoes/ItemDaLista'
import {
  SEM_FILTROS,
  useFila,
  useSolicitacoes,
  useTrocarFiltros,
  type Filtros as Escolhas,
} from '@/aprovacoes/consultas'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import {
  Botao,
  FalhaDaLista,
  ListaCarregando,
  ListaVazia,
  Opcoes,
  RolarAteOsFiltros,
  Tela,
  Texto,
} from '@/ui'

type Opcao = 'pendencias' | 'todas'

const OPCOES: readonly { valor: Opcao; rotulo: string }[] = [
  { valor: 'pendencias', rotulo: TEXTOS.opcaoPendencias },
  { valor: 'todas', rotulo: TEXTOS.opcaoTodas },
]

export default function Aprovacoes() {
  const [opcao, definirOpcao] = useState<Opcao>('pendencias')
  const cliente = useQueryClient()
  // Fica aqui, e não em `Pendencias`, porque a contagem aparece na opção mesmo com "Todas" aberta.
  const fila = useFila()
  // Fica na tela, e não na lista, para continuar valendo depois de passar por "Pendências".
  const [filtros, definirFiltros] = useState<Escolhas>(SEM_FILTROS)
  // O atalho do painel é lido uma vez; um valor fora das opções é ignorado.
  const { opcao: parametro } = useLocalSearchParams()
  const pedida = OPCOES.find((item) => item.valor === parametro)?.valor

  useEffect(() => {
    if (!pedida) return
    void cliente.invalidateQueries({ queryKey: ['aprovacoes', 'fila'] })
    definirOpcao(pedida)
    router.setParams({ opcao: undefined })
  }, [pedida, cliente])

  // A fila vem inteira (RF-044): o tamanho dela é o número de pendências.
  const quantas = fila.data?.length
  const opcoes = OPCOES.map((item) =>
    item.valor === 'pendencias' && quantas !== undefined
      ? {
          ...item,
          visivel: TEXTOS.opcaoComContagem(item.rotulo, quantas),
          leitura: TEXTOS.emAnalise(quantas),
        }
      : item,
  )
  return (
    <Tela>
      <View style={estilos.topo}>
        <Texto variante="titulo" accessibilityRole="header">
          {TEXTOS.aprovacoesTitulo}
        </Texto>
        <Opcoes opcoes={opcoes} escolhida={opcao} aoEscolher={definirOpcao} prefixo="aprovacoes" />
      </View>
      {opcao === 'pendencias' ? (
        <Pendencias fila={fila} />
      ) : (
        <Todas filtros={filtros} aoFiltrar={definirFiltros} />
      )}
    </Tela>
  )
}

// Só o que o usuário pode decidir agora, da que espera há mais tempo, inteira, como a API devolve (RF-044).
function Pendencias({ fila }: { fila: ReturnType<typeof useFila> }) {
  if (!fila.data) {
    return (
      <View style={estilos.lista}>
        {fila.isError ? (
          <FalhaDaLista mensagem={mensagemDoErro(fila.error)} aoTentar={() => void fila.refetch()} />
        ) : (
          <ListaCarregando />
        )}
      </View>
    )
  }
  return (
    <FlatList
      testID="aprovacoes-fila"
      data={fila.data}
      keyExtractor={(item) => item.id}
      contentContainerStyle={estilos.lista}
      refreshControl={<RefreshControl refreshing={fila.isRefetching} onRefresh={() => void fila.refetch()} />}
      ListEmptyComponent={<ListaVazia texto={TEXTOS.nadaParaDecidir} />}
      renderItem={({ item, index }) => <ItemDaLista item={item} posicao={index} />}
    />
  )
}

// Todas, da mais recente para a mais antiga, 20 por vez, com filtros (RF-122).
function Todas({ filtros, aoFiltrar }: { filtros: Escolhas; aoFiltrar: (novos: Escolhas) => void }) {
  const conectado = useConectado()
  const lista = useSolicitacoes(filtros)
  const trocarFiltros = useTrocarFiltros(filtros, aoFiltrar)
  const itens = lista.data?.pages.flatMap((pagina) => pagina.itens) ?? []
  const rolagem = useRef<FlatList<(typeof itens)[number]>>(null)
  const rolar = useCallback(
    (alto: number) => rolagem.current?.scrollToOffset({ offset: alto, animated: false }),
    [],
  )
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
        <FalhaDaLista mensagem={mensagemDoErro(lista.error)} aoTentar={() => void lista.refetch()} />
      </View>
    )
  }
  return (
    <RolarAteOsFiltros value={rolar}>
      <FlatList
        ref={rolagem}
        testID="aprovacoes-lista"
        data={itens}
        keyExtractor={(item) => item.id}
        contentContainerStyle={estilos.lista}
        refreshControl={
          <RefreshControl refreshing={lista.isRefetching} onRefresh={() => void lista.refetch()} />
        }
        ListHeaderComponent={cabecalho}
        ListEmptyComponent={
          lista.data ? <ListaVazia texto={TEXTOS.nenhumaSolicitacao} /> : <ListaCarregando />
        }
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
        renderItem={({ item }) => <ItemDaLista item={item} />}
      />
    </RolarAteOsFiltros>
  )
}

const estilos = StyleSheet.create({
  // O alvo de 48 das opções já traz 4 de respiro em cima e embaixo: somado, são os 14 dos cartões.
  topo: { paddingHorizontal: 16, paddingTop: 8, gap: 10 },
  lista: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 24, gap: 14 },
  cabecalho: { gap: 8 },
})
