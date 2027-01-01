import Ionicons from '@expo/vector-icons/Ionicons'
import type { ComponentProps, ReactNode } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import type { Tema } from '@/marca/tema'

import { ALVO_MINIMO } from './Botao'
import { IconeDeInformacao, type Explicacao } from './IconeDeInformacao'
import { Texto } from './Texto'
import { Tocavel } from './Tocavel'

export type Icone = ComponentProps<typeof Ionicons>['name']

// Acima disto, o número tomaria o lugar do título: desce para baixo dele (RNF-21).
const FONTE_GRANDE = 1.3

interface Props {
  icone: Icone
  titulo: string
  detalhe?: string | readonly string[]
  valor?: string
  corDoValor?: keyof Tema
  aoTocar?: () => void
  /** O que o leitor de tela diz do botão, quando não é a soma dos textos. */
  rotulo?: string
  desabilitado?: boolean
  /** Ao lado do título, como um selo. */
  aoLado?: ReactNode
  /** O que o título quer dizer. O ícone fica fora da linha, que pode ser um botão. */
  informacao?: Explicacao
  /** Abaixo dos detalhes. */
  children?: ReactNode
  testID?: string
}

// Uma linha de um cartão: vira botão só quando leva a algum lugar. Os textos podem vir de pessoas: só texto.
export function LinhaDeItem({ informacao, ...props }: Props) {
  if (!informacao) return <Item {...props} />
  return (
    <View style={estilos.comInformacao}>
      <View style={estilos.meio}>
        <Item {...props} />
      </View>
      <IconeDeInformacao informacao={informacao} />
    </View>
  )
}

function Item(props: Omit<Props, 'informacao'>) {
  const { icone, titulo, detalhe = [], valor, corDoValor = 'texto', aoTocar, rotulo, testID } = props
  const { desabilitado = false, aoLado, children } = props
  const { tema } = useMarca()
  const { fontScale } = useWindowDimensions()
  const detalhes = typeof detalhe === 'string' ? [detalhe] : detalhe
  const numero = valor !== undefined && (
    <Texto
      variante="numero"
      numberOfLines={1}
      adjustsFontSizeToFit
      style={[estilos.numero, { color: tema[corDoValor] }]}
    >
      {valor}
    </Texto>
  )
  const embaixo = fontScale > FONTE_GRANDE
  const conteudo = (
    <>
      <View
        testID={testID && `${testID}-icone`}
        style={[estilos.icone, { backgroundColor: tema.cartaoSutil }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Ionicons name={icone} size={20} color={tema.textoDestaque} />
      </View>
      <View style={estilos.meio}>
        {aoLado ? (
          <View style={estilos.titulo}>
            <Texto style={estilos.nome}>{titulo}</Texto>
            {aoLado}
          </View>
        ) : (
          <Texto>{titulo}</Texto>
        )}
        {detalhes.map((texto, indice) => (
          <Texto key={indice} variante="suave">
            {texto}
          </Texto>
        ))}
        {children}
        {embaixo && numero}
      </View>
      {!embaixo && numero}
    </>
  )
  if (!aoTocar) {
    return (
      <View testID={testID} style={[estilos.linha, Boolean(children) && estilos.noAlto]}>
        {conteudo}
      </View>
    )
  }
  return (
    <Tocavel
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={rotulo ?? [titulo, ...detalhes, valor].filter(Boolean).join(', ')}
      accessibilityState={desabilitado ? { disabled: true } : undefined}
      disabled={desabilitado}
      aoTocar={aoTocar}
      style={estilos.linha}
    >
      {conteudo}
      {valor === undefined && <Ionicons name="chevron-forward" size={18} color={tema.textoSuave} />}
    </Tocavel>
  )
}

const estilos = StyleSheet.create({
  comInformacao: { flexDirection: 'row', alignItems: 'center' },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: ALVO_MINIMO,
    paddingVertical: 12,
  },
  // Com botões ou campos embaixo, o ícone acompanha o título.
  noAlto: { alignItems: 'flex-start' },
  icone: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  meio: { flex: 1 },
  titulo: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, rowGap: 4 },
  nome: { flexShrink: 1 },
  numero: { flexShrink: 0, maxWidth: '50%' },
})
