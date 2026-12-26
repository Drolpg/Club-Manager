import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import {
  useAcoesGeraisComunicacao,
  usePodeEnviarDocumento,
  usePodeRegistrarAta,
  useVeDocumentos,
} from '@/documentos/acoesGerais'
import { ListaDeDocumentos } from '@/documentos/ListaDeDocumentos'
import { useSairDaArea } from '@/envio/useSairDaArea'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { TEXTOS } from '@/textos'
import { Botao, GrupoDeBotoes, Tela, Texto, useLetraGrande } from '@/ui'

// A área de documentos e atas (RF-167). A área e os botões de envio seguem só as ações gerais
// da API (ADR-026): se a API deixa de dar acesso, a área fecha e volta ao "Início".
export default function AreaDeDocumentos() {
  const acoes = useAcoesGeraisComunicacao()
  const podeEnviar = usePodeEnviarDocumento()
  const podeRegistrarAta = usePodeRegistrarAta()
  const veDocumentos = useVeDocumentos()
  const semAcesso = acoes.data !== undefined && !veDocumentos
  useSairDaArea(semAcesso)

  // Com a letra grande, o título e os botões tomariam um terço da tela: rolam com a lista. "Voltar" não.
  const rola = useLetraGrande()
  const botoes = (podeEnviar || podeRegistrarAta) && (
    <View style={!rola && estilos.topo} testID="documentos-topo">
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
  )

  return (
    <Tela>
      <TopoComVoltar
        titulo={rola ? undefined : TEXTOS.documentosTitulo}
        testID="documentos-voltar"
        semHistorico="/"
      />
      {!rola && botoes}
      <ListaDeDocumentos>
        {rola && (
          <>
            <Texto variante="titulo" accessibilityRole="header">
              {TEXTOS.documentosTitulo}
            </Texto>
            {botoes}
          </>
        )}
      </ListaDeDocumentos>
    </Tela>
  )
}

// Com os 10 do começo da lista, os botões ficam a 14 dela, como um cartão do outro.
const estilos = StyleSheet.create({ topo: { paddingHorizontal: 16, paddingBottom: 4 } })
