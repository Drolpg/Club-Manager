import { StyleSheet, View } from 'react-native'

import { ALVO_MINIMO, Campo, RAIO_DO_CONTROLE } from '@/ui'

import { useMarca } from './ProvedorDeMarca'

const COR = /^#[0-9A-Fa-f]{6}$/

interface Props {
  rotulo: string
  valor: string
  /** A cor salva, mostrada enquanto o texto está incompleto. */
  vigente: string
  aoMudar: (valor: string) => void
  dica?: string
  erros?: string[]
  testID: string
}

/** Cor digitada como texto, com amostra ao lado. Quem valida o formato é a API (RNF-16). */
export function CampoDeCor({ rotulo, valor, vigente, aoMudar, dica, erros, testID }: Props) {
  const { tema } = useMarca()
  const amostra = (
    // Decorativa para o leitor de tela: o texto do campo já diz o valor (RNF-21).
    <View
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        estilos.amostra,
        { backgroundColor: COR.test(valor) ? valor : vigente, borderColor: tema.bordaCampo },
      ]}
    />
  )
  return (
    <Campo
      rotulo={rotulo}
      valor={valor}
      aoMudar={aoMudar}
      dica={dica}
      erros={erros}
      maxLength={7}
      autoCapitalize="none"
      aoLado={amostra}
    />
  )
}

const estilos = StyleSheet.create({
  amostra: {
    width: ALVO_MINIMO,
    height: ALVO_MINIMO,
    borderRadius: RAIO_DO_CONTROLE,
    borderWidth: 2,
  },
})
