import Ionicons from '@expo/vector-icons/Ionicons'
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'

import { ALVO_MINIMO } from './Botao'
import { Texto } from './Texto'

export interface Opcao<Valor extends string> {
  valor: Valor
  rotulo: string
  /** O que aparece no lugar do rótulo, quando ele leva uma contagem. */
  visivel?: string
  /** O que o leitor de tela diz depois do rótulo. */
  leitura?: string
}

interface Props<Valor extends string> {
  opcoes: readonly Opcao<Valor>[]
  escolhida: Valor
  aoEscolher: (valor: Valor) => void
  /** Vira o testID da barra ("x-opcoes") e o de cada opção ("x-opcao-valor"). */
  prefixo: string
}

/** Leva a opção escolhida ao meio da linha e diz de que lado há mais opções. */
function useLinhaQueAcompanha(escolhida: string) {
  const rolagem = useRef<ComponentRef<typeof ScrollView>>(null)
  const medidas = useRef({ rolado: 0, largura: 0, conteudo: 0 })
  const opcoes = useRef(new Map<string, { x: number; width: number }>())
  const [haMais, definirHaMais] = useState({ antes: false, depois: false })

  const rolarAteAEscolhida = useCallback(
    (animated: boolean) => {
      const opcao = opcoes.current.get(escolhida)
      const { largura } = medidas.current
      if (!opcao || largura === 0) return
      rolagem.current?.scrollTo({ x: Math.max(0, opcao.x - (largura - opcao.width) / 2), animated })
    },
    [escolhida],
  )

  // Ao abrir, as medidas ainda não chegaram: quem rola é a chegada delas.
  useEffect(() => rolarAteAEscolhida(true), [rolarAteAEscolhida])

  const medir = (novas: Partial<typeof medidas.current>) => {
    Object.assign(medidas.current, novas)
    const { rolado, largura, conteudo } = medidas.current
    // Um ponto de folga: a rolagem para em frações.
    const antes = rolado > 1
    const depois = rolado + largura < conteudo - 1
    if (antes !== haMais.antes || depois !== haMais.depois) definirHaMais({ antes, depois })
  }

  return {
    rolagem,
    haMais,
    medir,
    medirALinha: (largura: number) => {
      medir({ largura })
      rolarAteAEscolhida(false)
    },
    medirAOpcao: (valor: string, { x, width }: { x: number; width: number }) => {
      opcoes.current.set(valor, { x, width })
      if (valor === escolhida) rolarAteAEscolhida(false)
    },
  }
}

// As opções do alto de uma área: a escolhida é uma pílula cheia, nas cores de texto trocadas. A barra rola
// para o lado em vez de quebrar a linha ou cortar um nome com a letra grande (RF-171, RNF-21).
export function Opcoes<Valor extends string>({ opcoes, escolhida, aoEscolher, prefixo }: Props<Valor>) {
  const { tema } = useMarca()
  const { rolagem, haMais, medir, medirALinha, medirAOpcao } = useLinhaQueAcompanha(escolhida)
  return (
    <View>
      <ScrollView
        ref={rolagem}
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="tablist"
        testID={`${prefixo}-opcoes`}
        style={estilos.barra}
        contentContainerStyle={estilos.opcoes}
        scrollEventThrottle={16}
        onLayout={({ nativeEvent }) => medirALinha(nativeEvent.layout.width)}
        onContentSizeChange={(conteudo) => medir({ conteudo })}
        onScroll={({ nativeEvent }) => medir({ rolado: nativeEvent.contentOffset.x })}
      >
        {opcoes.map(({ valor, rotulo, visivel, leitura }) => {
          const ativa = valor === escolhida
          return (
            <Pressable
              key={valor}
              accessibilityRole="tab"
              accessibilityLabel={rotulo}
              accessibilityState={{ selected: ativa }}
              accessibilityValue={leitura === undefined ? undefined : { text: leitura }}
              onPress={() => aoEscolher(valor)}
              onLayout={({ nativeEvent }) => medirAOpcao(valor, nativeEvent.layout)}
              style={estilos.opcao}
              testID={`${prefixo}-opcao-${valor}`}
            >
              <View
                testID={`${prefixo}-opcao-${valor}-pilula`}
                style={[estilos.pilula, { backgroundColor: ativa ? tema.texto : 'transparent' }]}
              >
                <Texto variante="forte" style={{ color: ativa ? tema.cartaoFundo : tema.textoSuave }}>
                  {visivel ?? rotulo}
                </Texto>
              </View>
            </Pressable>
          )
        })}
      </ScrollView>
      {haMais.antes && <Seta lado="antes" testID={`${prefixo}-opcoes-ha-antes`} />}
      {haMais.depois && <Seta lado="depois" testID={`${prefixo}-opcoes-ha-depois`} />}
    </View>
  )
}

// Só um sinal, por cima da ponta da linha: o toque passa para a opção embaixo, e o leitor de tela já percorre
// as opções todas.
function Seta({ lado, testID }: { lado: 'antes' | 'depois'; testID: string }) {
  const { tema } = useMarca()
  return (
    <View
      testID={testID}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[estilos.ponta, lado === 'antes' ? estilos.pontaEsquerda : estilos.pontaDireita]}
    >
      <View style={[estilos.seta, { backgroundColor: tema.cartaoFundo, borderColor: tema.cartaoBorda }]}>
        <Ionicons
          name={lado === 'antes' ? 'chevron-back' : 'chevron-forward'}
          size={16}
          color={tema.textoSuave}
        />
      </View>
    </View>
  )
}

const estilos = StyleSheet.create({
  barra: { flexGrow: 0 },
  opcoes: { flexDirection: 'row', alignItems: 'center', columnGap: 6 },
  // O alvo é maior que o desenho.
  opcao: { minHeight: 48, minWidth: ALVO_MINIMO, justifyContent: 'center' },
  pilula: { borderRadius: 12, paddingVertical: 11, paddingHorizontal: 16 },
  ponta: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' },
  pontaEsquerda: { left: 0 },
  pontaDireita: { right: 0 },
  seta: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
