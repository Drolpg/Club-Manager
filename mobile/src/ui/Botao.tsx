import { Pressable, StyleSheet, Text } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { FONTES } from '@/marca/tema'

export const ALVO_MINIMO = 44
export const RAIO_DO_CONTROLE = 14
const ALTURA = 46

interface Props {
  rotulo: string
  aoTocar: () => void
  /** "link" é só o texto na cor do clube, com o mesmo alvo de um botão. */
  variante?: 'principal' | 'secundario' | 'destaque' | 'link'
  desabilitado?: boolean
  testID?: string
}

export function Botao({ rotulo, aoTocar, variante = 'principal', desabilitado = false, testID }: Props) {
  const { tema } = useMarca()
  const cores = {
    principal: [tema.marcaPrimaria, tema.marcaPrimariaPressionada, tema.textoSobrePrimaria],
    secundario: [tema.cartaoSutil, tema.cartaoSutil, tema.texto],
    destaque: [tema.destaqueAcao, tema.destaqueAcao, tema.destaqueTextoSobreAcao],
    link: ['transparent', 'transparent', tema.textoDestaque],
  } as const
  const [corDoFundo, corPressionada, corDoTexto] = cores[variante]
  const comSombra = !desabilitado && (variante === 'principal' || variante === 'destaque')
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
        variante === 'link' && estilos.link,
        {
          backgroundColor: pressed ? corPressionada : corDoFundo,
          // Só o principal tem cor de pressionado: nos outros, o toque aparece na opacidade.
          opacity: desabilitado ? 0.5 : pressed && variante !== 'principal' ? 0.85 : 1,
        },
        comSombra && { boxShadow: `0px 10px 26px -10px ${corDoFundo}` },
      ]}
    >
      <Text style={[estilos.rotulo, { color: corDoTexto }]}>{rotulo}</Text>
    </Pressable>
  )
}

const estilos = StyleSheet.create({
  botao: {
    minHeight: ALTURA,
    minWidth: ALVO_MINIMO,
    borderRadius: RAIO_DO_CONTROLE,
    paddingHorizontal: 20,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  link: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  rotulo: { fontFamily: FONTES.textoForte, fontSize: 14, textAlign: 'center' },
})
