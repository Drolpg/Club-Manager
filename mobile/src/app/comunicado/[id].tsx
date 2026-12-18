import { useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native'

import { AcoesDoComunicado } from '@/comunicados/AcoesDoComunicado'
import { CabecalhoDoComunicado } from '@/comunicados/CabecalhoDoComunicado'
import { ComentariosDoComunicado } from '@/comunicados/ComentariosDoComunicado'
import { chaveDosComentariosDoComunicado, useDetalheDoComunicado } from '@/comunicados/consultas'
import { DocumentosDoComunicado } from '@/comunicados/DocumentosDoComunicado'
import { QuemReagiu } from '@/comunicados/QuemReagiu'
import { ReacoesDoComunicado } from '@/comunicados/ReacoesDoComunicado'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Tela, Texto } from '@/ui'

// O detalhe do comunicado sobre as abas (RF-167): tudo vem da API; as ações, só pelo `acoes` (RNF-16).
export default function DetalheDoComunicadoTela() {
  const { id, aviso: avisoDaRota } = useLocalSearchParams<{ id: string; aviso?: string }>()
  const cliente = useQueryClient()
  const detalhe = useDetalheDoComunicado(id)
  const [aberta, definirAberta] = useState<string | null>(null)
  const [aviso, definirAviso] = useState<string | null>(null)
  const comunicado = detalhe.data

  // A edição volta ao detalhe com um parâmetro fixo, trocado aqui pelo texto do catálogo.
  useEffect(() => {
    if (avisoDaRota !== 'atualizado') return
    definirAviso(TEXTOS.comunicadoAtualizado)
    router.setParams({ aviso: undefined })
  }, [avisoDaRota])

  return (
    <Tela>
      <TopoComVoltar titulo={comunicado?.titulo ?? ''} testID="comunicado-voltar" semHistorico="/" />
      {!comunicado ? (
        <View style={estilos.conteudo}>
          {detalhe.isError ? (
            <Texto variante="erro">{mensagemDoErro(detalhe.error)}</Texto>
          ) : (
            <Texto variante="suave">{TEXTOS.carregando}</Texto>
          )}
        </View>
      ) : (
        <ScrollView
          testID="detalhe-do-comunicado"
          contentContainerStyle={estilos.conteudo}
          refreshControl={
            <RefreshControl
              refreshing={detalhe.isRefetching}
              onRefresh={() => {
                void detalhe.refetch()
                void cliente.invalidateQueries({ queryKey: chaveDosComentariosDoComunicado(id) })
              }}
            />
          }
        >
          <CabecalhoDoComunicado comunicado={comunicado} />
          <DocumentosDoComunicado documentos={comunicado.documentos} />
          <ReacoesDoComunicado comunicado={comunicado} />
          <QuemReagiu reacoes={comunicado.reacoes} />
          {aviso && (
            <Texto variante="forte" testID="comunicado-aviso">
              {aviso}
            </Texto>
          )}
          <AcoesDoComunicado
            comunicado={comunicado}
            aberta={aberta}
            aoAbrir={(acao) => {
              definirAviso(null)
              definirAberta(acao)
            }}
            aoConcluir={definirAviso}
          />
          <ComentariosDoComunicado comunicado={comunicado} />
        </ScrollView>
      )}
    </Tela>
  )
}

const estilos = StyleSheet.create({ conteudo: { padding: 24, gap: 16 } })
