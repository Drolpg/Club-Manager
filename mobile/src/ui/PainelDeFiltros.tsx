import { createContext, useContext, useRef, useState, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'

import { Botao } from './Botao'
import { Cartao } from './Cartao'

/** A lista diz como rolar até os filtros: com o painel fechado, o resultado fica logo abaixo deles. */
export const RolarAteOsFiltros = createContext<(alto: number) => void>(() => undefined)

interface Props {
  /** Quantos filtros do painel estão ligados: vai no nome do botão. A busca à vista não conta. */
  ativos: number
  aoLimpar: () => void
  /** Quando há o que limpar além dos filtros ligados. */
  podeLimpar?: boolean
  children: ReactNode
  /** Começo dos testIDs: "x-filtros", "x-painel-de-filtros", "x-limpar-filtros" e "x-ver-resultados". */
  prefixo: string
}

// O botão discreto à direita que abre as escolhas de uma lista num cartão.
export function PainelDeFiltros(props: Props) {
  const { ativos, aoLimpar, podeLimpar = ativos > 0, children, prefixo } = props
  const [aberto, definirAberto] = useState(false)
  const rolarAteAqui = useContext(RolarAteOsFiltros)
  const alto = useRef(0)
  return (
    <View
      style={estilos.filtros}
      onLayout={({ nativeEvent }) => {
        alto.current = nativeEvent.layout.y
      }}
      testID={`${prefixo}-area-dos-filtros`}
    >
      <View style={estilos.botao}>
        <Botao
          rotulo={ativos > 0 ? TEXTOS.filtrosAtivos(ativos) : TEXTOS.filtros}
          variante="secundario"
          aoTocar={() => definirAberto((atual) => !atual)}
          testID={`${prefixo}-filtros`}
        />
      </View>
      {aberto && (
        <Cartao testID={`${prefixo}-painel-de-filtros`}>
          <View>{children}</View>
          <Botao
            rotulo={TEXTOS.limparFiltros}
            variante="secundario"
            aoTocar={aoLimpar}
            desabilitado={!podeLimpar}
            testID={`${prefixo}-limpar-filtros`}
          />
          <Botao
            rotulo={TEXTOS.verResultados}
            aoTocar={() => {
              definirAberto(false)
              rolarAteAqui(alto.current)
            }}
            testID={`${prefixo}-ver-resultados`}
          />
        </Cartao>
      )}
    </View>
  )
}

const estilos = StyleSheet.create({
  filtros: { gap: 10 },
  botao: { alignSelf: 'flex-end' },
})
