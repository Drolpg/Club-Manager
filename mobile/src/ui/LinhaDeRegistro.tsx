import type { ReactNode } from 'react'
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'

import { ALVO_MINIMO } from './Botao'
import { LinhaDoCartao } from './LinhaDoCartao'
import { Selo } from './Selo'
import { Texto } from './Texto'

// Acima disto, o que está à direita tomaria o lugar do título: desce para baixo dele (RNF-21).
const FONTE_GRANDE = 1.3

interface SeloDoRegistro {
  texto: string
  tom: Parameters<typeof Selo>[0]['tom']
  /** Lido no lugar do texto; sem ele, "Situação: x". */
  rotulo?: string
}

interface PropsDoConteudo {
  titulo: string
  /** O título da linha de uma lista é texto comum; o de um cartão separado, 16. */
  emCartao?: boolean
  /** Cada linha é um grupo de pedaços que quebram inteiros. */
  detalhes?: readonly (readonly string[])[]
  valor?: string
  selos?: readonly SeloDoRegistro[]
  /** O que vem abaixo dos detalhes. */
  children?: ReactNode
}

function useEmColuna(): boolean {
  return useWindowDimensions().fontScale > FONTE_GRANDE
}

function Conteudo(props: PropsDoConteudo) {
  const { titulo, emCartao = false, detalhes = [], valor, selos = [], children } = props
  const embaixo = useEmColuna()
  return (
    <>
      <View style={!embaixo && estilos.meio}>
        <Texto variante={emCartao ? 'subtitulo' : 'texto'}>{titulo}</Texto>
        {detalhes.map((pedacos, linha) => (
          <View key={linha} style={estilos.detalhe}>
            {pedacos.map((pedaco, indice) => (
              <Texto key={indice} variante="suave">
                {pedaco}
              </Texto>
            ))}
          </View>
        ))}
        {children}
      </View>
      {(valor !== undefined || selos.length > 0) && (
        <View style={embaixo ? estilos.empilhado : estilos.direita}>
          {valor !== undefined && (
            <Texto variante="numero" numberOfLines={1} adjustsFontSizeToFit>
              {valor}
            </Texto>
          )}
          {selos.map(({ texto, tom, rotulo }) => (
            <Selo
              key={texto}
              texto={texto}
              tom={tom}
              rotulo={rotulo ?? TEXTOS.seloDeSituacao(texto)}
              aDireita={!embaixo}
            />
          ))}
        </View>
      )}
    </>
  )
}

// O que um cartão de lista mostra: o título e os detalhes, com o valor e a situação à direita.
export function CorpoDoRegistro({ testID, ...conteudo }: PropsDoConteudo & { testID?: string }) {
  const embaixo = useEmColuna()
  return (
    <View testID={testID} style={embaixo ? estilos.empilhado : estilos.emLinha}>
      <Conteudo emCartao {...conteudo} />
    </View>
  )
}

interface Props extends Omit<PropsDoConteudo, 'emCartao'> {
  id: string
  primeira: boolean
  ultima: boolean
  /** Reúne todos os dados do item para o leitor de tela (RNF-21). */
  rotulo?: string
  aoTocar?: () => void
  testID?: string
}

// Uma faixa do cartão de uma lista paginada: um botão inteiro quando leva a algum lugar.
export function LinhaDeRegistro(props: Props) {
  const { id, primeira, ultima, rotulo, aoTocar, testID, ...conteudo } = props
  const { tema } = useMarca()
  const embaixo = useEmColuna()
  const estilo = [
    estilos.item,
    embaixo ? estilos.empilhado : estilos.emLinha,
    !primeira && [estilos.divisoria, { borderTopColor: tema.cartaoBorda }],
  ]
  return (
    <LinhaDoCartao primeira={primeira} ultima={ultima} testID={`linha-${id}`}>
      {rotulo === undefined ? (
        <View testID={testID} style={estilo}>
          <Conteudo {...conteudo} />
        </View>
      ) : (
        <Pressable
          testID={testID}
          accessibilityRole="button"
          accessibilityLabel={rotulo}
          disabled={!aoTocar}
          onPress={aoTocar}
          style={({ pressed }) => [estilo, pressed && estilos.pressionado]}
        >
          <Conteudo {...conteudo} />
        </Pressable>
      )}
    </LinhaDoCartao>
  )
}

const estilos = StyleSheet.create({
  item: { minHeight: ALVO_MINIMO, minWidth: ALVO_MINIMO, paddingVertical: 12 },
  emLinha: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  empilhado: { flexDirection: 'column', alignItems: 'flex-start', gap: 6 },
  divisoria: { borderTopWidth: 1 },
  pressionado: { opacity: 0.85 },
  meio: { flex: 1 },
  detalhe: { flexDirection: 'row', flexWrap: 'wrap' },
  direita: { flexShrink: 0, maxWidth: '50%', alignItems: 'flex-end', gap: 2 },
})
