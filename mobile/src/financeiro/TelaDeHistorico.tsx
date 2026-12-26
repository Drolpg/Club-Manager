import type { UseQueryResult } from '@tanstack/react-query'
import { RefreshControl, ScrollView, StyleSheet } from 'react-native'

import { mensagemDoErro } from '@/textos'
import { FalhaDaLista, ListaCarregando, Tela } from '@/ui'

import type { RegistroDoHistorico } from './consultas'
import { ListaDeHistorico } from './ListaDeHistorico'
import { TopoComVoltar } from './TopoComVoltar'

// Tela própria do histórico de uma recorrência ou suspensão, que não têm detalhe unitário na API.
export function TelaDeHistorico({
  titulo,
  historico,
  textoDaAcao,
  testIDLista,
}: {
  titulo: string
  historico: UseQueryResult<RegistroDoHistorico[]>
  textoDaAcao: (acao: string) => string
  testIDLista: string
}) {
  return (
    <Tela>
      <TopoComVoltar titulo={titulo} testID="historico-voltar" />
      <ScrollView
        testID="tela-de-historico"
        contentContainerStyle={estilos.conteudo}
        refreshControl={
          <RefreshControl refreshing={historico.isRefetching} onRefresh={() => void historico.refetch()} />
        }
      >
        {historico.data ? (
          <ListaDeHistorico registros={historico.data} textoDaAcao={textoDaAcao} testID={testIDLista} />
        ) : historico.isError ? (
          <FalhaDaLista
            mensagem={mensagemDoErro(historico.error)}
            aoTentar={() => void historico.refetch()}
          />
        ) : (
          <ListaCarregando />
        )}
      </ScrollView>
    </Tela>
  )
}

const estilos = StyleSheet.create({
  conteudo: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 14 },
})
