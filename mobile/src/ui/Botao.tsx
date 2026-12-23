import { Pressable, StyleSheet, Text } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { FONTES } from '@/marca/tema'

export const ALVO_MINIMO = 44
export const RAIO_DO_CONTROLE = 14

interface Props {
  rotulo: string
  aoTocar: () => void
  variante?: 'principal' | 'secundario'
  desabilitado?: boolean
  testID?: string
}

export function Botao({ rotulo, aoTocar, variante = 'principal', desabilitado = false, testID }: Props) {
  const { tema } = useMarca()
  const principal = variante === 'principal'
  const corDoTexto = principal ? tema.textoSobrePrimaria : tema.textoSobreSecundaria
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
          backgroundColor: principal
            ? pressed
              ? tema.marcaPrimariaPressionada
              : tema.marcaPrimaria
            : tema.marcaSecundaria,
          opacity: desabilitado ? 0.5 : 1,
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
