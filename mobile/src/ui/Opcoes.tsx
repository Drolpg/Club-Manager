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

const LARGURA_DA_COLUNA = 30

type Lado = 'antes' | 'depois'

/** Leva a opção escolhida ao meio da linha, diz de que lado há mais opções e anda para ele. */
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

  // Traz para a ponta a primeira opção que não cabia inteira daquele lado, sem passar do fim nem do começo.
  const andar = (lado: Lado) => {
    const { rolado, largura, conteudo } = medidas.current
    const emOrdem = [...opcoes.current.values()].sort((uma, outra) => uma.x - outra.x)
    let x: number
    if (lado === 'depois') {
      const cortada = emOrdem.find((opcao) => opcao.x + opcao.width > rolado + largura + 1)
      // A opção mais larga que a área não anda: a linha avança uma largura.
      x = cortada && cortada.x > rolado + 1 ? cortada.x : rolado + largura
    } else {
      const cortada = emOrdem.findLast((opcao) => opcao.x < rolado - 1)
      const ateElaCaber = cortada ? cortada.x + cortada.width - largura : 0
      x = ateElaCaber < rolado - 1 ? ateElaCaber : rolado - largura
    }
    rolagem.current?.scrollTo({ x: Math.max(0, Math.min(x, conteudo - largura)), animated: true })
  }

  return {
    rolagem,
    haMais,
    cabe,
    medir,
    andar,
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
  const linha = useLinhaQueAcompanha(escolhida)
  const { rolagem, haMais, cabe, medir, andar, medirALinha, medirAOpcao } = linha
  return (
    <View
      testID={`${prefixo}-opcoes-linha`}
      style={estilos.linha}
      onLayout={({ nativeEvent }) => medir({ linha: nativeEvent.layout.width })}
    >
      {!cabe && <Coluna lado="antes" prefixo={prefixo} haMais={haMais.antes} aoAndar={andar} />}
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
      {!cabe && <Coluna lado="depois" prefixo={prefixo} haMais={haMais.depois} aoAndar={andar} />}
    </View>
  )
}

interface PropsDaColuna {
  lado: Lado
  prefixo: string
  haMais: boolean
  aoAndar: (lado: Lado) => void
}

// Fica mesmo sem a seta, para a linha não mudar de tamanho enquanto rola. O leitor de tela já percorre as
// opções e rola a linha: para ele, a seta não existe. A área de toque passa da coluna para a margem da tela,
// não para cima dos nomes.
function Coluna({ lado, prefixo, haMais, aoAndar }: PropsDaColuna) {
  const antes = lado === 'antes'
  return (
    <View
      testID={`${prefixo}-opcoes-coluna-${lado}`}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={estilos.coluna}
    >
      {haMais && (
        <Pressable
          testID={`${prefixo}-opcoes-toque-${lado}`}
          focusable={false}
          onPress={() => aoAndar(lado)}
          style={[estilos.toque, antes ? estilos.toqueEsquerdo : estilos.toqueDireito]}
        >
          <Seta lado={lado} testID={`${prefixo}-opcoes-ha-${lado}`} />
        </Pressable>
      )}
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
  coluna: { width: LARGURA_DA_COLUNA },
  toque: { position: 'absolute', top: 0, bottom: 0, width: ALVO_MINIMO, justifyContent: 'center' },
  // O desenho fica na ponta da coluna, como sem a área de toque.
  toqueEsquerdo: { right: 0, alignItems: 'flex-start', paddingLeft: ALVO_MINIMO - LARGURA_DA_COLUNA },
  toqueDireito: { left: 0, alignItems: 'flex-end', paddingRight: ALVO_MINIMO - LARGURA_DA_COLUNA },
  seta: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
