import { useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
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
import { mudou } from '@/envio/descarte'
import { mensagemDoErro, TEXTOS } from '@/textos'
import {
  FalhaDaLista,
  itensDasPaginas,
  ListaCarregando,
  ListaEmCartao,
  ListaVazia,
  Opcoes,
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
      ListHeaderComponent={
        // O que está na tela pode estar velho.
        fila.isError ? (
          <FalhaDaLista mensagem={mensagemDoErro(fila.error)} aoTentar={() => void fila.refetch()} />
        ) : undefined
      }
      ListEmptyComponent={
        <ListaVazia texto={TEXTOS.nadaParaDecidir} orientacao={TEXTOS.orientacoes.pendencias} />
      }
      renderItem={({ item, index }) => <ItemDaLista item={item} posicao={index} />}
    />
  )
}

// Todas, da mais recente para a mais antiga, 20 por vez, com busca e filtros (RF-122, RF-172).
function Todas({ filtros, aoFiltrar }: { filtros: Escolhas; aoFiltrar: (novos: Escolhas) => void }) {
  const lista = useSolicitacoes(filtros)
  const trocarFiltros = useTrocarFiltros(filtros, aoFiltrar)
  return (
    <ListaEmCartao
      separados
      consulta={lista}
      itens={itensDasPaginas(lista.data)}
      chave={(item) => item.id}
      desenhar={(item) => <ItemDaLista item={item} />}
      vazio={TEXTOS.nenhumaSolicitacao}
      orientacao={TEXTOS.orientacoes.solicitacoes}
      filtrada={mudou(filtros, SEM_FILTROS)}
      busca={filtros.busca}
      testID="aprovacoes-lista"
      testIDDeMais="aprovacoes-carregar-mais"
    >
      <Filtros filtros={filtros} aoMudar={trocarFiltros} />
    </ListaEmCartao>
  )
}

const estilos = StyleSheet.create({
  // O alvo de 48 das opções já traz 4 de respiro em cima e embaixo: somado, são os 14 dos cartões.
  topo: { paddingHorizontal: 16, paddingTop: 8, gap: 10 },
  lista: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 24, gap: 14 },
})
