import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import { usePodePublicarComunicado, useVeDespublicados, useVeFeed } from '@/comunicados/acoesGerais'
import { ListaDoFeed } from '@/comunicados/ListaDoFeed'
import { useAcoesGeraisComunicacao } from '@/documentos/acoesGerais'
import { useSairDaArea } from '@/envio/useSairDaArea'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { TEXTOS } from '@/textos'
import { Botao, GrupoDeBotoes, Tela } from '@/ui'

// A área do feed de comunicados e pautas (RF-167). Os botões de publicar e de despublicados
// seguem só as ações gerais da API (ADR-026); se `ver_feed` deixa de vir, a área fecha para o "Início".
export default function AreaDoFeed() {
  const acoes = useAcoesGeraisComunicacao()
  const podePublicar = usePodePublicarComunicado()
  const veDespublicados = useVeDespublicados()
  const veFeed = useVeFeed()
  const semAcesso = acoes.data !== undefined && !veFeed
  useSairDaArea(semAcesso)

  return (
    <Tela>
      <TopoComVoltar titulo={TEXTOS.feedTitulo} testID="feed-voltar" semHistorico="/" />
      {(podePublicar || veDespublicados) && (
        <View style={estilos.topo} testID="feed-topo">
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
      )}
      <ListaDoFeed />
    </Tela>
  )
}

// Com os 10 do começo da lista, os botões ficam a 14 dela, como um cartão do outro.
const estilos = StyleSheet.create({ topo: { paddingHorizontal: 16, paddingBottom: 4 } })
