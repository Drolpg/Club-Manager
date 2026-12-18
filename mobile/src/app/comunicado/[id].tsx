import { useLocalSearchParams } from 'expo-router'
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native'

import { AcoesDoComunicado } from '@/comunicados/AcoesDoComunicado'
import { CabecalhoDoComunicado } from '@/comunicados/CabecalhoDoComunicado'
import { useDetalheDoComunicado } from '@/comunicados/consultas'
import { DocumentosDoComunicado } from '@/comunicados/DocumentosDoComunicado'
import { QuemReagiu } from '@/comunicados/QuemReagiu'
import { ReacoesDoComunicado } from '@/comunicados/ReacoesDoComunicado'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Tela, Texto } from '@/ui'

// O detalhe do comunicado sobre as abas (RF-167): tudo vem da API; as ações, só pelo `acoes` (RNF-16).
export default function DetalheDoComunicadoTela() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const detalhe = useDetalheDoComunicado(id)
  const comunicado = detalhe.data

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
            <RefreshControl refreshing={detalhe.isRefetching} onRefresh={() => void detalhe.refetch()} />
          }
        >
          <CabecalhoDoComunicado comunicado={comunicado} />
          <DocumentosDoComunicado documentos={comunicado.documentos} />
          <ReacoesDoComunicado comunicado={comunicado} />
          <QuemReagiu reacoes={comunicado.reacoes} />
          <AcoesDoComunicado comunicado={comunicado} />
        </ScrollView>
      )}
    </Tela>
  )
}

const estilos = StyleSheet.create({ conteudo: { padding: 24, gap: 16 } })
