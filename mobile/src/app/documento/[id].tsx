import { useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native'

import type { ComprovanteEscolhido } from '@/arquivos/comprovantes'
import { AbrirVersao } from '@/documentos/AbrirVersao'
import { AcoesDoDocumento } from '@/documentos/AcoesDoDocumento'
import { CabecalhoDoDocumento } from '@/documentos/CabecalhoDoDocumento'
import { ComunicadosQueIndexam } from '@/documentos/ComunicadosQueIndexam'
import { useDetalheDoDocumento } from '@/documentos/consultas'
import { SecaoDeVersoes } from '@/documentos/SecaoDeVersoes'
import { useFotoRecuperada } from '@/financeiro/fotoRecuperada'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Tela, Texto } from '@/ui'

// O detalhe do documento sobre as abas (RF-098): tudo vem da API; as ações, só pelo `acoes` (RNF-16).
export default function DetalheDoDocumentoTela() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const detalhe = useDetalheDoDocumento(id)
  const [aberta, definirAberta] = useState<string | null>(null)
  const [aviso, definirAviso] = useState<string | null>(null)
  const [fotoPendente, definirFotoPendente] = useState<ComprovanteEscolhido | null>(null)
  const documento = detalhe.data
  // A nova versão é a única ação com arquivo: uma foto recuperada depois de o Android fechar o app a abre.
  const podeEnviarNovaVersao = Boolean(documento?.acoes.includes('nova_versao'))
  const foto = useFotoRecuperada(podeEnviarNovaVersao)

  useEffect(() => {
    if (foto?.comprovante && podeEnviarNovaVersao) {
      definirFotoPendente(foto.comprovante)
      definirAberta('nova_versao')
    }
  }, [foto, podeEnviarNovaVersao])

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
          {aviso && (
            <Texto variante="forte" testID="documento-aviso-acao">
              {aviso}
            </Texto>
          )}
          <AcoesDoDocumento
            documento={documento}
            aberta={aberta}
            fotoRecuperada={fotoPendente}
            aoAbrir={(acao) => {
              definirAviso(null)
              if (acao === null) definirFotoPendente(null)
              definirAberta(acao)
            }}
            aoConcluir={(texto) => {
              definirFotoPendente(null)
              definirAviso(texto)
            }}
          />
          <SecaoDeVersoes documentoId={documento.id} versoes={documento.versoes} />
          <ComunicadosQueIndexam comunicados={documento.comunicados} />
        </ScrollView>
      )}
    </Tela>
  )
}

const estilos = StyleSheet.create({ conteudo: { padding: 24, gap: 16 } })
