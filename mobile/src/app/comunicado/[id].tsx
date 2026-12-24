import { useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { useAcoesDoComunicado } from '@/comunicados/AcoesDoComunicado'
import { CabecalhoDoComunicado } from '@/comunicados/CabecalhoDoComunicado'
import { ComentariosDoComunicado } from '@/comunicados/ComentariosDoComunicado'
import {
  chaveDosComentariosDoComunicado,
  useDetalheDoComunicado,
  type Comunicado,
} from '@/comunicados/consultas'
import { DocumentosDoComunicado } from '@/comunicados/DocumentosDoComunicado'
import { QuemReagiu } from '@/comunicados/QuemReagiu'
import { ReacoesDoComunicado } from '@/comunicados/ReacoesDoComunicado'
import { linhaDoComunicado } from '@/comunicados/rotulos'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { mensagemDoErro, TEXTOS } from '@/textos'
import {
  DestaqueDoDetalhe,
  DetalheComAcoes,
  FalhaDaLista,
  ListaCarregando,
  Tela,
  Texto,
} from '@/ui'

// O detalhe do comunicado sobre as abas (RF-167): tudo vem da API; as ações, só pelo `acoes` (RNF-16).
export default function DetalheDoComunicadoTela() {
  const { id, aviso: avisoDaRota } = useLocalSearchParams<{ id: string; aviso?: string }>()
  const detalhe = useDetalheDoComunicado(id)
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
      <TopoComVoltar testID="comunicado-voltar" semHistorico="/" />
      {comunicado ? (
        <Aberto comunicado={comunicado} detalhe={detalhe} aviso={aviso} aoAvisar={definirAviso} />
      ) : (
        <View style={estilos.conteudo}>
          {detalhe.isError ? (
            <FalhaDaLista
              mensagem={mensagemDoErro(detalhe.error)}
              aoTentar={() => void detalhe.refetch()}
            />
          ) : (
            <ListaCarregando />
          )}
        </View>
      )}
    </Tela>
  )
}

interface PropsDoAberto {
  comunicado: Comunicado
  detalhe: ReturnType<typeof useDetalheDoComunicado>
  aviso: string | null
  aoAvisar: (aviso: string | null) => void
}

function Aberto({ comunicado, detalhe, aviso, aoAvisar }: PropsDoAberto) {
  const cliente = useQueryClient()
  const [aberta, definirAberta] = useState<string | null>(null)
  const acoes = useAcoesDoComunicado({
    comunicado,
    aberta,
    aoAbrir: (acao) => {
      aoAvisar(null)
      definirAberta(acao)
    },
    aoConcluir: aoAvisar,
  })
  return (
    <DetalheComAcoes
      testID="detalhe-do-comunicado"
      atualizando={detalhe.isRefetching}
      aoAtualizar={() => {
        void detalhe.refetch()
        void cliente.invalidateQueries({ queryKey: chaveDosComentariosDoComunicado(comunicado.id) })
      }}
      destaque={
        <>
          <DestaqueDoDetalhe
            testID="destaque-do-comunicado"
            titulo={comunicado.titulo}
            detalhes={[linhaDoComunicado(comunicado)]}
          />
          {aviso && (
            <Texto variante="forte" testID="comunicado-aviso">
              {aviso}
            </Texto>
          )}
        </>
      }
      {...acoes}
    >
      <CabecalhoDoComunicado comunicado={comunicado} />
      <DocumentosDoComunicado documentos={comunicado.documentos} />
      <ReacoesDoComunicado comunicado={comunicado} />
      <QuemReagiu reacoes={comunicado.reacoes} />
      <ComentariosDoComunicado comunicado={comunicado} />
    </DetalheComAcoes>
  )
}

const estilos = StyleSheet.create({
  conteudo: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 14 },
})
