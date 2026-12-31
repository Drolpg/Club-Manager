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
  // `linha` é a largura toda; `largura`, a da área que rola, menor quando há as colunas das setas.
  const medidas = useRef({ rolado: 0, largura: 0, conteudo: 0, linha: 0 })
  const opcoes = useRef(new Map<string, { x: number; width: number }>())
  const [haMais, definirHaMais] = useState({ antes: false, depois: false })
  const [cabe, definirCabe] = useState(true)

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
    const { rolado, largura, conteudo, linha } = medidas.current
    // Um ponto de folga: a rolagem para em frações.
    const antes = rolado > 1
    const depois = rolado + largura < conteudo - 1
    if (antes !== haMais.antes || depois !== haMais.depois) definirHaMais({ antes, depois })
    // Pela largura toda, que não muda com as colunas nem com a rolagem: a linha não fica indo e voltando.
    definirCabe(linha === 0 || conteudo <= linha + 1)
  }

  return {
    rolagem,
    haMais,
    cabe,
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
// para o lado em vez de quebrar a linha ou cortar um nome com a letra grande (RF-171, RNF-21). Quando não cabe,
// as setas ficam em colunas próprias, uma de cada lado: por cima da linha, cobriam o nome da ponta.
export function Opcoes<Valor extends string>({ opcoes, escolhida, aoEscolher, prefixo }: Props<Valor>) {
  const { tema } = useMarca()
  const { rolagem, haMais, cabe, medir, medirALinha, medirAOpcao } = useLinhaQueAcompanha(escolhida)
  return (
    <View
      testID={`${prefixo}-opcoes-linha`}
      style={estilos.linha}
      onLayout={({ nativeEvent }) => medir({ linha: nativeEvent.layout.width })}
    >
      {!cabe && <Coluna lado="antes" prefixo={prefixo} haMais={haMais.antes} />}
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
      {!cabe && <Coluna lado="depois" prefixo={prefixo} haMais={haMais.depois} />}
    </View>
  )
}

type Lado = 'antes' | 'depois'

// Fica mesmo sem a seta, para a linha não mudar de tamanho enquanto rola. Só um sinal: o leitor de tela já
// percorre as opções todas.
function Coluna({ lado, prefixo, haMais }: { lado: Lado; prefixo: string; haMais: boolean }) {
  return (
    <View
      testID={`${prefixo}-opcoes-coluna-${lado}`}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[estilos.coluna, lado === 'antes' ? estilos.colunaEsquerda : estilos.colunaDireita]}
    >
      {haMais && <Seta lado={lado} testID={`${prefixo}-opcoes-ha-${lado}`} />}
    </View>
  )
}

function Seta({ lado, testID }: { lado: Lado; testID: string }) {
  const { tema } = useMarca()
  return (
    <View
      testID={testID}
      style={[estilos.seta, { backgroundColor: tema.cartaoFundo, borderColor: tema.cartaoBorda }]}
    >
      <Ionicons
        name={lado === 'antes' ? 'chevron-back' : 'chevron-forward'}
        size={16}
        color={tema.textoSuave}
      />
    </View>
  )
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row' },
  // Ocupa a linha toda e encolhe para dar lugar às colunas.
  barra: { flexGrow: 1, flexShrink: 1 },
  opcoes: { flexDirection: 'row', alignItems: 'center', columnGap: 6 },
  // O alvo é maior que o desenho.
  opcao: { minHeight: 48, minWidth: ALVO_MINIMO, justifyContent: 'center' },
  pilula: { borderRadius: 12, paddingVertical: 11, paddingHorizontal: 16 },
  coluna: { width: 30, justifyContent: 'center' },
  colunaEsquerda: { alignItems: 'flex-start' },
  colunaDireita: { alignItems: 'flex-end' },
  seta: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
