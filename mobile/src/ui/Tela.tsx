import type { ReactNode } from 'react'
import { StyleSheet } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'

import { Faixa } from './Faixa'

// Toda tela avisa quando não há rede; o que já foi carregado continua (RF-171).
export function Tela({ children, testID }: { children: ReactNode; testID?: string }) {
  const { tema } = useMarca()
  const conectado = useConectado()
  return (
    <SafeAreaView testID={testID} style={[estilos.tela, { backgroundColor: tema.fundo }]}>
      {!conectado && <Faixa texto={TEXTOS.faixaSemConexao} testID="faixa-sem-conexao" />}
      {children}
    </SafeAreaView>
  )
}

const estilos = StyleSheet.create({ tela: { flex: 1 } })
