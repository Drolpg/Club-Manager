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

// As opções do alto de uma área: a escolhida é uma pílula cheia, nas cores de texto trocadas. A barra rola
// para o lado em vez de quebrar a linha ou cortar um nome com a letra grande (RF-171, RNF-21).
export function Opcoes<Valor extends string>({ opcoes, escolhida, aoEscolher, prefixo }: Props<Valor>) {
  const { tema } = useMarca()
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="tablist"
      testID={`${prefixo}-opcoes`}
      style={estilos.barra}
      contentContainerStyle={estilos.opcoes}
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
  )
}

const estilos = StyleSheet.create({
  barra: { flexGrow: 0 },
  opcoes: { flexDirection: 'row', alignItems: 'center', columnGap: 6 },
  // O alvo é maior que o desenho.
  opcao: { minHeight: 48, minWidth: ALVO_MINIMO, justifyContent: 'center' },
  pilula: { borderRadius: 12, paddingVertical: 11, paddingHorizontal: 16 },
})
