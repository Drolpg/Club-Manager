import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import { usePodePublicarComunicado, useVeDespublicados, useVeFeed } from '@/comunicados/acoesGerais'
import { ListaDoFeed } from '@/comunicados/ListaDoFeed'
import { useAcoesGeraisComunicacao } from '@/documentos/acoesGerais'
import { useSairDaArea } from '@/envio/useSairDaArea'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { TEXTOS } from '@/textos'
import { Botao, GrupoDeBotoes, Tela, Texto, useLetraGrande } from '@/ui'

// A área do feed de comunicados e pautas (RF-167). Os botões de publicar e de despublicados
// seguem só as ações gerais da API (ADR-026); se `ver_feed` deixa de vir, a área fecha para o "Início".
export default function AreaDoFeed() {
  const acoes = useAcoesGeraisComunicacao()
  const podePublicar = usePodePublicarComunicado()
  const veDespublicados = useVeDespublicados()
  const veFeed = useVeFeed()
  const semAcesso = acoes.data !== undefined && !veFeed
  useSairDaArea(semAcesso)

  // Com a letra grande, o título e os botões tomariam um terço da tela: rolam com a lista. "Voltar" não.
  const rola = useLetraGrande()
  const botoes = (podePublicar || veDespublicados) && (
    <View style={!rola && estilos.topo} testID="feed-topo">
      <GrupoDeBotoes>
        {podePublicar && (
          <Botao
            rotulo={TEXTOS.publicarComunicado}
            aoTocar={() => router.push('/comunicado/novo')}
            testID="feed-publicar"
          />
        )}
        {veDespublicados && (
          <Botao
            rotulo={TEXTOS.despublicados}
            variante="secundario"
            aoTocar={() => router.push('/despublicados')}
            testID="feed-despublicados"
          />
        )}
      </GrupoDeBotoes>
    </View>
  )

  return (
    <Tela>
      <TopoComVoltar
        titulo={rola ? undefined : TEXTOS.feedTitulo}
        testID="feed-voltar"
        semHistorico="/"
      />
      {!rola && botoes}
      <ListaDoFeed>
        {rola && (
          <>
            <Texto variante="titulo" accessibilityRole="header">
              {TEXTOS.feedTitulo}
            </Texto>
            {botoes}
          </>
        )}
      </ListaDoFeed>
    </Tela>
  )
}

// Com os 10 do começo da lista, os botões ficam a 14 dela, como um cartão do outro.
const estilos = StyleSheet.create({ topo: { paddingHorizontal: 16, paddingBottom: 4 } })
