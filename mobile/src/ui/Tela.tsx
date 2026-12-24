import type { ReactNode } from 'react'
import { StyleSheet, useWindowDimensions } from 'react-native'
import { SafeAreaView, type Edge } from 'react-native-safe-area-context'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'

import { Faixa } from './Faixa'
import { Luz } from './Luz'

// Embaixo, quem desconta a margem do sistema é a barra de abas: as duas juntas deixariam uma faixa vazia.
const BORDAS_COM_BARRA: readonly Edge[] = ['top', 'left', 'right']

interface Props {
  children: ReactNode
  /** Fora da sessão não há barra de abas: a tela desconta também a margem de baixo. */
  semBarra?: boolean
  testID?: string
}

// Toda tela tem as duas luzes no topo, paradas atrás do conteúdo, e avisa quando não há rede; o que já foi
// carregado continua (RF-171).
export function Tela({ children, semBarra = false, testID }: Props) {
  const { tema } = useMarca()
  const { width, height } = useWindowDimensions()
  const conectado = useConectado()
  return (
    <SafeAreaView
      testID={testID}
      edges={semBarra ? undefined : BORDAS_COM_BARRA}
      style={[estilos.tela, { backgroundColor: tema.fundo }]}
    >
      <Luz
        testID={testID ? `${testID}-luz` : undefined}
        fundo={tema.telaFundo}
        focos={[
          { cor: tema.telaLuzSuave, cx: width * 1.05, cy: height * 0.08, rx: 420, ry: 300, alcance: 0.7 },
          { cor: tema.telaLuz, cx: width * 0.12, cy: height * -0.06, rx: 520, ry: 340, alcance: 0.7 },
        ]}
      />
      {!conectado && <Faixa texto={TEXTOS.faixaSemConexao} testID="faixa-sem-conexao" />}
      {children}
    </SafeAreaView>
  )
}

const estilos = StyleSheet.create({ tela: { flex: 1 } })
