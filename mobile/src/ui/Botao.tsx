import { Pressable, StyleSheet, Text } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { FONTES } from '@/marca/tema'

export const ALVO_MINIMO = 44
export const RAIO_DO_CONTROLE = 14

interface Props {
  rotulo: string
  aoTocar: () => void
  variante?: 'principal' | 'secundario' | 'destaque'
  desabilitado?: boolean
  testID?: string
}

export function Botao({ rotulo, aoTocar, variante = 'principal', desabilitado = false, testID }: Props) {
  const { tema } = useMarca()
  const cores = {
    principal: [tema.marcaPrimaria, tema.marcaPrimariaPressionada, tema.textoSobrePrimaria],
    secundario: [tema.marcaSecundaria, tema.marcaSecundaria, tema.textoSobreSecundaria],
    destaque: [tema.destaqueAcao, tema.destaqueAcao, tema.destaqueTextoSobreAcao],
  } as const
  const [corDoFundo, corPressionada, corDoTexto] = cores[variante]
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      accessibilityState={{ disabled: desabilitado }}
      disabled={desabilitado}
      onPress={aoTocar}
      style={({ pressed }) => [
        estilos.botao,
        {
          backgroundColor: pressed ? corPressionada : corDoFundo,
          // A ação do destaque não tem cor de pressionado: o toque aparece na opacidade.
          opacity: desabilitado ? 0.5 : pressed && variante === 'destaque' ? 0.85 : 1,
        },
      ]}
    >
      <Text style={[estilos.rotulo, { color: corDoTexto }]}>{rotulo}</Text>
    </Pressable>
  )
}

const estilos = StyleSheet.create({
  botao: {
    minHeight: ALVO_MINIMO,
    minWidth: ALVO_MINIMO,
    borderRadius: RAIO_DO_CONTROLE,
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rotulo: { fontFamily: FONTES.textoForte, fontSize: 16 },
})
