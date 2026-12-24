import { useState, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'

import { Botao } from './Botao'
import { Cartao } from './Cartao'

interface Props {
  /** Quantos filtros estão ligados: vai no nome do botão. */
  ativos: number
  aoLimpar: () => void
  /** Quando há o que limpar além dos filtros ligados. */
  podeLimpar?: boolean
  children: ReactNode
  /** Começo dos testIDs: "x-filtros", "x-painel-de-filtros" e "x-limpar-filtros". */
  prefixo: string
}

// O botão discreto à direita que abre as escolhas de uma lista num cartão.
export function PainelDeFiltros(props: Props) {
  const { ativos, aoLimpar, podeLimpar = ativos > 0, children, prefixo } = props
  const [aberto, definirAberto] = useState(false)
  return (
    <View style={estilos.filtros}>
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
        </Cartao>
      )}
    </View>
  )
}

const estilos = StyleSheet.create({
  filtros: { gap: 10 },
  botao: { alignSelf: 'flex-end' },
})
