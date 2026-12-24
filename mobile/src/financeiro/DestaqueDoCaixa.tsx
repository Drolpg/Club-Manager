import { StyleSheet, useWindowDimensions, View } from 'react-native'

import type { components } from '@/api/esquema'
import { reais } from '@/formatos/dinheiro'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'
import { Destaque, Texto } from '@/ui'

// Acima disto, a cifra desce para baixo do nome dela (RNF-21).
const FONTE_GRANDE = 1.3

// As três cifras como a API devolve: o app não soma nem compara, e por isso nenhuma é maior que as outras.
export function DestaqueDoCaixa({ visao }: { visao: components['schemas']['VisaoDoCaixa'] }) {
  const { tema } = useMarca()
  const { fontScale } = useWindowDimensions()
  const cifras = [
    [TEXTOS.entradasValidadas, visao.total_entradas_validadas],
    [TEXTOS.saidasLiquidadas, visao.total_saidas_liquidadas],
    [TEXTOS.comprometido, visao.total_comprometido],
  ] as const
  return (
    <Destaque
      testID="visao-do-caixa"
      topo={
        <Texto variante="saudacao" accessibilityRole="header" style={{ color: tema.destaqueTexto }}>
          {TEXTOS.visaoDoCaixa}
        </Texto>
      }
    >
      <View style={estilos.cifras}>
        {cifras.map(([nome, valor]) => (
          <View key={nome} accessible style={fontScale > FONTE_GRANDE ? undefined : estilos.linha}>
            <Texto variante="suave" style={{ color: tema.destaqueTextoSuave }}>
              {nome}
            </Texto>
            <Texto
              variante="numero"
              numberOfLines={1}
              adjustsFontSizeToFit
              style={{ color: tema.destaqueTexto }}
            >
              {reais(valor)}
            </Texto>
          </View>
        ))}
      </View>
    </Destaque>
  )
}

const estilos = StyleSheet.create({
  cifras: { marginTop: 14, gap: 10 },
  linha: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
})
