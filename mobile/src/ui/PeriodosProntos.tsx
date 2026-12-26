import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { diaDeHoje } from '@/formatos/calendario'
import { periodosProntos, type NomeDoPeriodo, type Periodo } from '@/formatos/periodos'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'

import { ALVO_MINIMO, RAIO_DO_CONTROLE } from './Botao'
import { Texto } from './Texto'

interface Props {
  tipo: 'dia' | 'mes'
  /** O que está nos campos agora; nulo quando outro campo vale no lugar deles. */
  atual: Periodo | null
  aoEscolher: (periodo: Periodo) => void
}

/** Um toque preenche o período. O escolhido fica marcado até uma das datas mudar. */
export function PeriodosProntos({ tipo, atual, aoEscolher }: Props) {
  const { tema } = useMarca()
  const [tocado, definirTocado] = useState<NomeDoPeriodo | null>(null)
  const prontos = periodosProntos(tipo, diaDeHoje())
  // Dois podem coincidir (em dezembro, o ano e os 12 meses): vale o que foi tocado.
  const iguais = prontos.filter(({ de, ate }) => de === atual?.de && ate === atual.ate)
  const marcado = iguais.find(({ id }) => id === tocado) ?? iguais[0]
  return (
    <View style={estilos.linha} testID="periodos-prontos">
      {prontos.map(({ id, de, ate }) => {
        const ativo = id === marcado?.id
        return (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityLabel={TEXTOS.calendario.periodosProntos[id]}
            accessibilityState={{ selected: ativo }}
            onPress={() => {
              definirTocado(id)
              aoEscolher({ de, ate })
            }}
            style={[
              estilos.periodo,
              { borderColor: tema.bordaCampo, backgroundColor: ativo ? tema.texto : 'transparent' },
            ]}
          >
            <Texto variante="forte" style={{ color: ativo ? tema.cartaoFundo : tema.texto }}>
              {TEXTOS.calendario.periodosProntos[id]}
            </Texto>
          </Pressable>
        )
      })}
    </View>
  )
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  periodo: {
    minHeight: ALVO_MINIMO,
    minWidth: ALVO_MINIMO,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: RAIO_DO_CONTROLE,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
})
