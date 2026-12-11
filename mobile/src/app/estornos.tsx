import { useState } from 'react'
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native'

import {
  ALVOS_DO_ESTORNO,
  useEstornos,
  useTrocarAlvoDosEstornos,
  type AlvoDoEstorno,
} from '@/financeiro/consultasDeSaidas'
import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { Grupo } from '@/financeiro/FiltrosDeSaidas'
import { ItemDoEstorno } from '@/financeiro/ItemDoEstorno'
import { textoDoAlvoDoEstorno } from '@/financeiro/rotulos'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Tela, Texto } from '@/ui'

// Estornos registrados, sobre as abas (RF-083, RF-165): de 20 em 20, filtrados pelo alvo, só em memória.
export default function EstornosRegistradosTela() {
  const conectado = useConectado()
  const [alvo, definirAlvo] = useState<AlvoDoEstorno | null>(null)
  const lista = useEstornos(alvo)
  const trocarAlvo = useTrocarAlvoDosEstornos(alvo, definirAlvo)
  const itens = lista.data?.pages.flatMap((pagina) => pagina.itens) ?? []
  const filtro = (
    <View style={estilos.filtro}>
      <Grupo
        titulo={TEXTOS.alvoDoEstorno}
        todas={TEXTOS.filtroTodos}
        escolhido={alvo}
        opcoes={ALVOS_DO_ESTORNO.map((valor) => ({ valor, rotulo: textoDoAlvoDoEstorno(valor) }))}
        aoEscolher={trocarAlvo}
        prefixo="estornos-alvo"
      />
      {lista.isFetchNextPageError && <Texto variante="erro">{mensagemDoErro(lista.error)}</Texto>}
    </View>
  )

  return (
    <Tela>
      <TopoComVoltar titulo={TEXTOS.estornosRegistrados} testID="estornos-voltar" />
      {lista.isError && !lista.data ? (
        <View style={estilos.lista}>
          {filtro}
          <FalhaDaArea erro={lista.error} aoTentar={() => void lista.refetch()} />
        </View>
      ) : (
        <FlatList
          testID="estornos-lista"
          data={itens}
          keyExtractor={(item) => item.id}
          contentContainerStyle={estilos.lista}
          refreshControl={
            <RefreshControl refreshing={lista.isRefetching} onRefresh={() => void lista.refetch()} />
          }
          ListHeaderComponent={filtro}
          ListEmptyComponent={lista.data ? <Texto>{TEXTOS.nenhumEstorno}</Texto> : undefined}
          ListFooterComponent={
            lista.hasNextPage ? (
              <Botao
                rotulo={TEXTOS.carregarMais}
                variante="secundario"
                aoTocar={() => void lista.fetchNextPage()}
                desabilitado={!conectado || lista.isFetchingNextPage}
                testID="estornos-carregar-mais"
              />
            ) : undefined
          }
          renderItem={({ item }) => <ItemDoEstorno item={item} />}
        />
      )}
    </Tela>
  )
}

const estilos = StyleSheet.create({
  lista: { padding: 24, gap: 12 },
  filtro: { gap: 6, marginBottom: 4 },
})
