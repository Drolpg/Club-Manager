import { useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'

import type { ComprovanteEscolhido } from '@/arquivos/comprovantes'
import { AbrirVersao } from '@/documentos/AbrirVersao'
import { useAcoesDoDocumento } from '@/documentos/AcoesDoDocumento'
import { DestaqueDoDocumento } from '@/documentos/CabecalhoDoDocumento'
import { ComunicadosQueIndexam } from '@/documentos/ComunicadosQueIndexam'
import { useDetalheDoDocumento, type DetalheDoDocumento } from '@/documentos/consultas'
import { SecaoDeVersoes } from '@/documentos/SecaoDeVersoes'
import { useFotoRecuperada } from '@/financeiro/fotoRecuperada'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { mensagemDoErro } from '@/textos'
import { Cartao, DetalheComAcoes, FalhaDaLista, ListaCarregando, Tela, Texto } from '@/ui'

// O detalhe do documento sobre as abas (RF-098): tudo vem da API; as ações, só pelo `acoes` (RNF-16).
export default function DetalheDoDocumentoTela() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const detalhe = useDetalheDoDocumento(id)
  const documento = detalhe.data
  // Junto da consulta: o aviso de sucesso e o detalhe novo aparecem no mesmo quadro.
  const [aberta, definirAberta] = useState<string | null>(null)
  const [aviso, definirAviso] = useState<string | null>(null)
  const [fotoPendente, definirFotoPendente] = useState<ComprovanteEscolhido | null>(null)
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
      <TopoComVoltar testID="documento-voltar" semHistorico="/" />
      {documento ? (
        <Aberto
          documento={documento}
          detalhe={detalhe}
          aberta={aberta}
          aviso={aviso}
          fotoPendente={fotoPendente}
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
  documento: DetalheDoDocumento
  detalhe: ReturnType<typeof useDetalheDoDocumento>
  aberta: string | null
  aviso: string | null
  fotoPendente: ComprovanteEscolhido | null
  aoAbrir: (acao: string | null) => void
  aoConcluir: (texto: string) => void
}

function Aberto(props: PropsDoAberto) {
  const { documento, detalhe, aberta, aviso, fotoPendente, aoAbrir, aoConcluir } = props
  const acoes = useAcoesDoDocumento({
    documento,
    aberta,
    fotoRecuperada: fotoPendente,
    aoAbrir,
    aoConcluir,
  })
  return (
    <DetalheComAcoes
      testID="detalhe-do-documento"
      atualizando={detalhe.isRefetching}
      aoAtualizar={() => void detalhe.refetch()}
      destaque={
        <>
          <DestaqueDoDocumento documento={documento} />
          {aviso && (
            <Texto variante="forte" testID="documento-aviso-acao">
              {aviso}
            </Texto>
          )}
        </>
      }
      {...acoes}
    >
      <Cartao>
        {documento.descricao ? <Texto>{documento.descricao}</Texto> : null}
        <AbrirVersao documentoId={documento.id} numero={null} testID="documento-abrir-vigente" />
      </Cartao>
      <SecaoDeVersoes documentoId={documento.id} versoes={documento.versoes} />
      <ComunicadosQueIndexam comunicados={documento.comunicados} />
    </DetalheComAcoes>
  )
}

const estilos = StyleSheet.create({
  conteudo: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 14 },
})
