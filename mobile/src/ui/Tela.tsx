import type { ReactNode } from 'react'
import { StyleSheet, useWindowDimensions } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'

import { Faixa } from './Faixa'
import { Luz } from './Luz'

// Toda tela tem as duas luzes no topo, paradas atrás do conteúdo, e avisa quando não há rede; o que já foi
// carregado continua (RF-171).
export function Tela({ children, testID }: { children: ReactNode; testID?: string }) {
  const { tema } = useMarca()
  const { width, height } = useWindowDimensions()
  const conectado = useConectado()
  return (
    <SafeAreaView testID={testID} style={[estilos.tela, { backgroundColor: tema.fundo }]}>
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
