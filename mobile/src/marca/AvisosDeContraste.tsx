import { StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'
import { Texto } from '@/ui'

import type { ConfiguracaoDaMarca } from './gestao'
import { useMarca } from './ProvedorDeMarca'

/** Os ajustes de contraste que a API fez nas cores: o app só os mostra (ADR-021). */
export function AvisosDeContraste({ avisos }: { avisos: ConfiguracaoDaMarca['avisos_contraste'] }) {
  const { tema } = useMarca()
  if (avisos.length === 0) return null
  return (
    <View accessibilityRole="alert" style={[estilos.caixa, { borderColor: tema.aviso }]}>
      <Texto variante="forte">{TEXTOS.marca.avisosDeContraste}</Texto>
      {avisos.map((aviso) => (
        <Texto key={`${aviso.tema}-${aviso.papel}`}>{TEXTOS.marca.avisoDeContraste(aviso)}</Texto>
      ))}
    </View>
  )
}

const estilos = StyleSheet.create({ caixa: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 8 } })
