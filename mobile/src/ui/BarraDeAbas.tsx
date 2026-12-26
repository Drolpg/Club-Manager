import type { Tabs } from 'expo-router'
import type { ComponentProps } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { FONTES } from '@/marca/tema'

import { Texto } from './Texto'
import { useTecladoAberto } from './useTecladoAberto'

type PropsDoTabs = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0]

export type PropsBarraDeAbas = PropsDoTabs & {
  /** Nomes de rotas que devem ficar fora da barra (por exemplo, abas não liberadas pela API). */
  ocultas?: readonly string[]
}

const TAMANHO_ICONE = 20
const ALTURA_MINIMA_ABA = 48
const LARGURA_MINIMA_ABA = 58
// Até aqui, as cinco abas cabem em 360 dp. Só o rótulo e o selo param de crescer: o alvo e o nome lido, não.
const CRESCIMENTO_MAXIMO = 1.2

// Barra de abas inferior que mostra todas as abas de uma vez, também com a letra a 200%: uma aba fora da
// tela não avisaria que existe. Numa tela mais estreita que 360 dp ela ainda rola (RF-171, RNF-21).
export function BarraDeAbas({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
  ocultas = [],
}: PropsBarraDeAbas) {
  const { tema } = useMarca()
  const margemSegura = useSafeAreaInsets()
  const digitando = useTecladoAberto()
  const baseInferior = insets?.bottom ?? margemSegura.bottom
  const rotaAtivaKey = state.routes[state.index]?.key

  const rotasVisiveis = state.routes.filter((rota) => {
    if (ocultas.includes(rota.name)) return false
    const estiloItem = StyleSheet.flatten(descriptors[rota.key]?.options.tabBarItemStyle)
    return estiloItem?.display !== 'none'
  })

  // Com o teclado aberto, ela subiria com a tela e tomaria o lugar do campo.
  if (digitando) return null

  return (
    <View
      style={[
        estilos.caixa,
        {
          backgroundColor: tema.cartaoFundo,
          borderTopColor: tema.cartaoBorda,
          paddingBottom: baseInferior,
        },
      ]}
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="tablist"
        testID="barra-de-abas"
        contentContainerStyle={estilos.conteudo}
      >
        {rotasVisiveis.map((rota) => {
          const ativa = rota.key === rotaAtivaKey
          const opcoes = descriptors[rota.key]?.options
          const cor = ativa ? tema.textoDestaque : tema.textoSuave
          const rotulo = opcoes?.title ?? rota.name
          const rotuloAcessivel = opcoes?.tabBarAccessibilityLabel ?? rotulo
          const testID = opcoes?.tabBarButtonTestID
          const badge = opcoes?.tabBarBadge
          const temBadge = badge !== undefined && String(badge).length > 0

          const aoTocar = () => {
            const evento = emitter.emit({
              type: 'tabPress',
              target: rota.key,
              canPreventDefault: true,
            })
            if (!ativa && !evento.defaultPrevented) {
              navigateToTab(rota.key)
            }
          }

          const aoSegurar = () => {
            emitter.emit({ type: 'tabLongPress', target: rota.key })
          }

          return (
            <Pressable
              key={rota.key}
              testID={testID}
              accessibilityRole="tab"
              accessibilityState={{ selected: ativa }}
              accessibilityLabel={rotuloAcessivel}
              onPress={aoTocar}
              onLongPress={aoSegurar}
              style={estilos.aba}
            >
              <View style={estilos.topoAba}>
                {opcoes?.tabBarIcon?.({ focused: ativa, color: cor, size: TAMANHO_ICONE })}
                {temBadge && (
                  <View
                    testID={testID ? `${testID}-selo` : undefined}
                    style={[estilos.selo, { backgroundColor: tema.erro }]}
                  >
                    <Texto
                      maxFontSizeMultiplier={CRESCIMENTO_MAXIMO}
                      style={[estilos.textoSelo, { color: tema.textoSobreErro }]}
                    >
                      {String(badge)}
                    </Texto>
                  </View>
                )}
              </View>
              <Texto
                maxFontSizeMultiplier={CRESCIMENTO_MAXIMO}
                style={[estilos.rotulo, ativa && estilos.rotuloDaAtiva, { color: cor }]}
              >
                {rotulo}
              </Texto>
              {/* A aba ativa não depende só da cor (RNF-21); o espaço fica reservado nas outras. */}
              <View style={estilos.lugarDaMarca}>
                {ativa && (
                  <View
                    testID={testID ? `${testID}-marca` : undefined}
                    style={[estilos.marcaDaAtiva, { backgroundColor: cor }]}
                  />
                )}
              </View>
            </Pressable>
          )
        })}
      </ScrollView>
    </View>
  )
}

const estilos = StyleSheet.create({
  caixa: { borderTopWidth: 1 },
  conteudo: { flexGrow: 1, justifyContent: 'space-around', alignItems: 'center' },
  aba: {
    minHeight: ALTURA_MINIMA_ABA,
    minWidth: LARGURA_MINIMA_ABA,
    paddingHorizontal: 4,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  topoAba: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  selo: {
    minWidth: 20,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoSelo: { fontFamily: FONTES.textoNegrito, fontSize: 12 },
  rotulo: { fontFamily: FONTES.texto, fontSize: 12 },
  rotuloDaAtiva: { fontFamily: FONTES.textoForte },
  lugarDaMarca: { height: 3 },
  marcaDaAtiva: { width: 16, height: 3, borderRadius: 3 },
})
