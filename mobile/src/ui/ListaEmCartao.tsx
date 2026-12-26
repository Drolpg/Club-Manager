import { useCallback, useRef, type ReactNode } from 'react'
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native'

import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'

import { Botao } from './Botao'
import { FalhaDaLista, ListaCarregando, ListaVazia } from './EstadosDaLista'
import { RolagemDaTela } from './mostrarInteiro'
import { RolarAteOsFiltros } from './PainelDeFiltros'
import { ResultadoDaBusca } from './ResultadoDaBusca'
import { Texto } from './Texto'

/** Uma consulta do TanStack Query, paginada ou não. */
interface Consulta {
  isError: boolean
  error: unknown
  isRefetching: boolean
  refetch: () => unknown
  hasNextPage?: boolean
  isFetchingNextPage?: boolean
  isFetchNextPageError?: boolean
  fetchNextPage?: () => unknown
}

interface Posicao {
  primeira: boolean
  ultima: boolean
}

interface Props<Item> {
  consulta: Consulta
  /** O que já chegou; sem nada ainda, undefined. */
  itens: readonly Item[] | undefined
  chave: (item: Item) => string
  desenhar: (item: Item, posicao: Posicao) => React.JSX.Element
  /** Um cartão por item, separados; sem isto, cada item é uma faixa do mesmo cartão. */
  separados?: boolean
  /** Sem ele, uma lista vazia não diz nada: o que veio antes já basta. */
  vazio?: string
  /** O que fazer com a lista vazia sem filtro; com filtro, a lista sugere limpar. */
  orientacao?: string
  filtrada?: boolean
  /** O texto que a API procurou, nas listas com busca: a lista diz o que ele achou. */
  busca?: string
  /** Quantos resultados já estão à vista antes da lista. */
  antesDaLista?: number
  textoDoErro?: (erro: unknown) => string
  /** O que mais se atualiza ao puxar a lista. */
  aoAtualizar?: () => void
  /** Há campos nas linhas: recortar a que sai da tela tiraria o foco e o teclado de quem digita nela. */
  comCampos?: boolean
  /** O que vem antes da lista e rola com ela. */
  children?: ReactNode
  testID?: string
  testIDDeMais?: string
}

const TELAS_PRONTAS = 7

/** Os itens de todas as páginas recebidas. */
export function itensDasPaginas<Item>(
  dados: { pages: readonly { itens: Item[] }[] } | undefined,
): Item[] | undefined {
  return dados?.pages.flatMap((pagina) => pagina.itens)
}

// Uma lista que rola com o que vem antes dela, com o carregamento, o vazio, a falha e "Carregar mais".
export function ListaEmCartao<Item>(props: Props<Item>) {
  const { consulta, itens, chave, desenhar, separados = false, vazio, aoAtualizar, children } = props
  const { textoDoErro = mensagemDoErro, busca, antesDaLista = 0, comCampos = false } = props
  const { orientacao, filtrada = false } = props
  const { testID, testIDDeMais } = props
  const conectado = useConectado()
  // A atualização que falhou com itens na tela: eles continuam, mas podem estar velhos.
  const desatualizada = Boolean(itens) && consulta.isError && !consulta.isFetchNextPageError
  const lista = useRef<FlatList<Item>>(null)
  const rolar = useCallback(
    (alto: number) => lista.current?.scrollToOffset({ offset: alto, animated: false }),
    [],
  )
  const rolagem = useCallback(() => lista.current?.getScrollResponder(), [])
  return (
    <RolarAteOsFiltros value={rolar}>
      <RolagemDaTela value={rolagem}>
        <FlatList
          ref={lista}
          testID={testID}
          data={itens ?? []}
          keyExtractor={chave}
          contentContainerStyle={[estilos.lista, separados && estilos.separados]}
          // Quantas telas ficam prontas, contando a que se vê: bastam três antes e três depois. Um cartão
          // pode guardar uma confirmação aberta, que se perde quando ele sai: para eles vale o padrão, dez.
          windowSize={separados ? undefined : TELAS_PRONTAS}
          removeClippedSubviews={comCampos ? false : undefined}
          // Com o teclado da busca aberto, o primeiro toque num item já vale.
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={consulta.isRefetching}
              onRefresh={() => {
                void consulta.refetch()
                aoAtualizar?.()
              }}
            />
          }
          ListHeaderComponent={
            children || desatualizada ? (
              <View style={[estilos.cabecalho, !separados && estilos.antesDoCartao]}>
                {desatualizada && (
                  <FalhaDaLista
                    mensagem={textoDoErro(consulta.error)}
                    aoTentar={() => void consulta.refetch()}
                  />
                )}
                {children}
                {busca !== undefined && (
                  <ResultadoDaBusca
                    busca={busca}
                    quantos={itens && itens.length + antesDaLista}
                    temMais={consulta.hasNextPage}
                  />
                )}
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            itens ? (
              vazio === undefined || busca ? undefined : (
                <ListaVazia
                  texto={vazio}
                  orientacao={filtrada ? TEXTOS.orientacoes.limpeOsFiltros : orientacao}
                />
              )
            ) : consulta.isError ? (
              <FalhaDaLista mensagem={textoDoErro(consulta.error)} aoTentar={() => void consulta.refetch()} />
            ) : (
              <ListaCarregando />
            )
          }
          ListFooterComponent={
            consulta.hasNextPage ? (
              <View style={[estilos.rodape, !separados && estilos.depoisDoCartao]}>
                {consulta.isFetchNextPageError && (
                  <Texto variante="erro">{textoDoErro(consulta.error)}</Texto>
                )}
                <Botao
                  rotulo={TEXTOS.carregarMais}
                  variante="secundario"
                  aoTocar={() => void consulta.fetchNextPage?.()}
                  desabilitado={!conectado || consulta.isFetchingNextPage}
                  testID={testIDDeMais}
                />
              </View>
            ) : undefined
          }
          renderItem={({ item, index }) =>
            desenhar(item, { primeira: index === 0, ultima: index === (itens?.length ?? 0) - 1 })
          }
        />
      </RolagemDaTela>
    </RolarAteOsFiltros>
  )
}

const estilos = StyleSheet.create({
  // Sem espaço entre os itens: eles são faixas do mesmo cartão.
  lista: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 24 },
  separados: { gap: 14 },
  cabecalho: { gap: 14 },
  antesDoCartao: { marginBottom: 14 },
  rodape: { gap: 8 },
  depoisDoCartao: { marginTop: 14 },
})
