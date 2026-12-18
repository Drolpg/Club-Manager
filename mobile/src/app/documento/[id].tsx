import { useLocalSearchParams } from 'expo-router'
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native'

import { AbrirVersao } from '@/documentos/AbrirVersao'
import { AcoesDoDocumento } from '@/documentos/AcoesDoDocumento'
import { CabecalhoDoDocumento } from '@/documentos/CabecalhoDoDocumento'
import { ComunicadosQueIndexam } from '@/documentos/ComunicadosQueIndexam'
import { useDetalheDoDocumento } from '@/documentos/consultas'
import { SecaoDeVersoes } from '@/documentos/SecaoDeVersoes'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Tela, Texto } from '@/ui'

// O detalhe do documento sobre as abas (RF-098): tudo vem da API; as ações, só pelo `acoes` (RNF-16).
export default function DetalheDoDocumentoTela() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const detalhe = useDetalheDoDocumento(id)
  const documento = detalhe.data

  return (
    <Tela>
      <TopoComVoltar titulo={documento?.titulo ?? ''} testID="documento-voltar" semHistorico="/" />
      {!documento ? (
        <View style={estilos.conteudo}>
          {detalhe.isError ? (
            <Texto variante="erro">{mensagemDoErro(detalhe.error)}</Texto>
          ) : (
            <Texto variante="suave">{TEXTOS.carregando}</Texto>
          )}
        </View>
      ) : (
        <ScrollView
          testID="detalhe-do-documento"
          contentContainerStyle={estilos.conteudo}
          refreshControl={
            <RefreshControl refreshing={detalhe.isRefetching} onRefresh={() => void detalhe.refetch()} />
          }
        >
          <CabecalhoDoDocumento documento={documento} />
          <AbrirVersao documentoId={documento.id} numero={null} testID="documento-abrir-vigente" />
          <AcoesDoDocumento documento={documento} aoAcionar={() => undefined} />
          <SecaoDeVersoes documentoId={documento.id} versoes={documento.versoes} />
          <ComunicadosQueIndexam comunicados={documento.comunicados} />
        </ScrollView>
      )}
    </Tela>
  )
}

const estilos = StyleSheet.create({ conteudo: { padding: 24, gap: 16 } })
