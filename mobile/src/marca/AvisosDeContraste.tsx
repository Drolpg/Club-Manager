import { View } from 'react-native'

import { TEXTOS } from '@/textos'
import { Cartao, Texto } from '@/ui'

import type { ConfiguracaoDaMarca } from './gestao'

/** Os ajustes de contraste que a API fez nas cores: o app só os mostra (ADR-021). */
export function AvisosDeContraste({ avisos }: { avisos: ConfiguracaoDaMarca['avisos_contraste'] }) {
  if (avisos.length === 0) return null
  return (
    <View accessibilityRole="alert">
      <Cartao borda="aviso" testID="marca-avisos">
        <Texto variante="forte">{TEXTOS.marca.avisosDeContraste}</Texto>
        {avisos.map((aviso) => (
          <Texto key={`${aviso.tema}-${aviso.papel}`}>{TEXTOS.marca.avisoDeContraste(aviso)}</Texto>
        ))}
      </Cartao>
    </View>
  )
}
