import { router, type Href } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'
import { ALVO_MINIMO, Texto } from '@/ui'

// "Voltar" leva à tela de onde a atual foi aberta; aberta direto, leva à aba Financeiro (ou ao destino que a
// tela informar, como o "Início" para as telas de eventos).
export function voltarDaTela(semHistorico: Href = '/financeiro') {
  if (router.canGoBack()) router.back()
  else router.navigate(semHistorico)
}

// O alto das telas que ficam sobre as abas: o link de volta e o título. Num detalhe carregado, o título está
// no destaque.
export function TopoComVoltar({
  titulo,
  destino,
  testID,
  semHistorico = '/financeiro',
  aoVoltar,
}: {
  titulo?: string
  /** De onde a tela foi aberta, à vista no link e dentro do nome lido; sem ele, o link diz "Voltar". */
  destino?: string
  testID: string
  semHistorico?: Href
  /** No lugar do caminho comum de volta. */
  aoVoltar?: () => void
}) {
  const { tema } = useMarca()
  return (
    <View style={estilos.topo}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={destino ? TEXTOS.voltarPara(destino) : TEXTOS.voltar}
        onPress={aoVoltar ?? (() => voltarDaTela(semHistorico))}
        style={estilos.voltar}
        testID={testID}
      >
        <Texto variante="forte" style={{ color: tema.textoDestaque }}>
          {TEXTOS.linkDeVolta(destino ?? TEXTOS.voltar)}
        </Texto>
      </Pressable>
      {Boolean(titulo) && (
        <Texto variante="titulo" accessibilityRole="header" style={estilos.titulo}>
          {titulo}
        </Texto>
      )}
    </View>
  )
}

const estilos = StyleSheet.create({
  topo: { paddingHorizontal: 16, paddingTop: 4 },
  voltar: {
    minWidth: ALVO_MINIMO,
    minHeight: ALVO_MINIMO,
    alignSelf: 'flex-start',
    justifyContent: 'center',
  },
  titulo: { paddingBottom: 10 },
})
