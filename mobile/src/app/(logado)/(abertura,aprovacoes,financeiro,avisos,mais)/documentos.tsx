import { router } from 'expo-router'
import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'

import {
  useAcoesGeraisComunicacao,
  usePodeEnviarDocumento,
  usePodeRegistrarAta,
  useVeDocumentos,
} from '@/documentos/acoesGerais'
import { ListaDeDocumentos } from '@/documentos/ListaDeDocumentos'
import { useNavegarNoFoco } from '@/envio/useNavegarNoFoco'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { TEXTOS } from '@/textos'
import { Botao, GrupoDeBotoes, Tela } from '@/ui'

// A área de documentos e atas (RF-167). A área e os botões de envio seguem só as ações gerais
// da API (ADR-026): se a API deixa de dar acesso, a área fecha e volta ao "Início".
export default function AreaDeDocumentos() {
  const acoes = useAcoesGeraisComunicacao()
  const podeEnviar = usePodeEnviarDocumento()
  const podeRegistrarAta = usePodeRegistrarAta()
  const veDocumentos = useVeDocumentos()
  const semAcesso = acoes.data !== undefined && !veDocumentos
  const navegarNoFoco = useNavegarNoFoco()

  // A tela sai da pilha da aba em que está; sem isso, ficaria nela, vazia, para quem voltasse à aba.
  useEffect(() => {
    if (!semAcesso) return
    navegarNoFoco(() => {
      router.dismissAll()
      router.dismissTo('/')
    })
  }, [semAcesso, navegarNoFoco])

  return (
    <Tela>
      <TopoComVoltar titulo={TEXTOS.documentosTitulo} testID="documentos-voltar" semHistorico="/" />
      {(podeEnviar || podeRegistrarAta) && (
        <View style={estilos.topo} testID="documentos-topo">
          <GrupoDeBotoes>
            {podeEnviar && (
              <Botao
                rotulo={TEXTOS.enviarDocumento}
                aoTocar={() => router.push('/documento/novo')}
                testID="documentos-enviar"
              />
            )}
            {podeRegistrarAta && (
              <Botao
                rotulo={TEXTOS.registrarAta}
                variante="secundario"
                aoTocar={() => router.push('/documento/ata')}
                testID="documentos-ata"
              />
            )}
          </GrupoDeBotoes>
        </View>
      )}
      <ListaDeDocumentos />
    </Tela>
  )
}

// Com os 10 do começo da lista, os botões ficam a 14 dela, como um cartão do outro.
const estilos = StyleSheet.create({ topo: { paddingHorizontal: 16, paddingBottom: 4 } })
