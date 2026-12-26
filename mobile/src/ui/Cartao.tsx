import { Children, isValidElement, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import type { Tema } from '@/marca/tema'

// A sombra não leva cor do clube: a do tema escuro é preta; a dos claros, um azul quase preto.
export function useSombraDoCartao(): string {
  const { nomeDoTema } = useMarca()
  return nomeDoTema === 'escuro' ? '0px 24px 50px -24px #000000' : '0px 18px 40px -22px #1B21454D'
}

interface Props {
  children: ReactNode
  testID?: string
  /** "linhas" põe uma divisória fina entre os filhos; "numero" é o cartão de um número só. */
  tipo?: 'normal' | 'linhas' | 'numero'
  borda?: keyof Tema
  /** Lido de uma vez, no lugar dos textos de dentro. */
  rotulo?: string
}

// A superfície sem título; com título, a Secao.
export function Cartao({ children, testID, tipo = 'normal', borda = 'cartaoBorda', rotulo }: Props) {
  const { tema } = useMarca()
  const boxShadow = useSombraDoCartao()
  const divisoria = [estilos.divisoria, { borderTopColor: tema.cartaoBorda }]
  return (
    <View
      testID={testID}
      accessible={rotulo !== undefined || undefined}
      accessibilityLabel={rotulo}
      style={[
        estilos.cartao,
        estilos[tipo],
        { backgroundColor: tema.cartaoFundo, borderColor: tema[borda], boxShadow },
      ]}
    >
      {tipo === 'linhas'
        ? Children.toArray(children).map((filho, indice) => (
            // A chave é a do filho: com um item novo no alto, o estado dos outros continua com eles.
            <View key={isValidElement(filho) ? filho.key : indice} style={indice > 0 && divisoria}>
              {filho}
            </View>
          ))
        : children}
    </View>
  )
}

const estilos = StyleSheet.create({
  cartao: { alignSelf: 'stretch', borderWidth: 1, borderRadius: 22 },
  normal: { padding: 20, gap: 12 },
  linhas: { paddingHorizontal: 16, paddingVertical: 6 },
  numero: { padding: 14, gap: 2 },
  divisoria: { borderTopWidth: 1 },
})
