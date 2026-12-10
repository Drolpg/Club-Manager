import type { UseQueryResult } from '@tanstack/react-query'
import { RefreshControl, ScrollView, StyleSheet } from 'react-native'

import { mensagemDoErro, TEXTOS } from '@/textos'
import { Tela, Texto } from '@/ui'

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
          <Texto variante="erro">{mensagemDoErro(historico.error)}</Texto>
        ) : (
          <Texto variante="suave">{TEXTOS.carregando}</Texto>
        )}
      </ScrollView>
    </Tela>
  )
}

const estilos = StyleSheet.create({ conteudo: { padding: 24, gap: 16 } })
