import { Pressable, StyleSheet, Text, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { FONTES } from '@/marca/tema'

export const ALVO_MINIMO = 44
export const RAIO_DO_CONTROLE = 14
const ALTURA = 46

/** "link" é só o texto na cor do clube, com o mesmo alvo de um botão; "perigo", só o contorno de erro. */
type Variante = 'principal' | 'secundario' | 'destaque' | 'link' | 'perigo'

interface Props {
  rotulo: string
  aoTocar: () => void
  variante?: Variante
  /** O texto à vista, quando ele é mais curto que o rótulo lido. */
  visivel?: string
  /** De qual item é o botão, onde ele se repete: o leitor de tela diz depois do rótulo. */
  doItem?: string
  desabilitado?: boolean
  testID?: string
}

function useCores(variante: Variante) {
  const { tema, nomeDoTema } = useMarca()
  const cores = {
    principal: [tema.marcaPrimaria, tema.marcaPrimariaPressionada, tema.textoSobrePrimaria],
    secundario: [tema.cartaoSutil, tema.cartaoSutil, tema.texto],
    destaque: [tema.destaqueAcao, tema.destaqueAcao, tema.destaqueTextoSobreAcao],
    link: ['transparent', 'transparent', tema.textoDestaque],
    perigo: ['transparent', 'transparent', tema.erro],
  } as const
  // A API manda a cor do botão sobre fundo escuro num token só: vale para o destaque e para o tema escuro.
  const noEscuro = variante === 'principal' && nomeDoTema === 'escuro'
  const [fundo, pressionada, texto] = cores[noEscuro ? 'destaque' : variante]
  const comSombra = variante === 'principal' || variante === 'destaque'
  return { fundo, pressionada, texto, sombra: comSombra && { boxShadow: `0px 10px 26px -10px ${fundo}` } }
}

export function Botao(props: Props) {
  const { rotulo, visivel, aoTocar, variante = 'principal', desabilitado = false, doItem, testID } = props
  const cores = useCores(variante)
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      accessibilityValue={doItem === undefined ? undefined : { text: doItem }}
      accessibilityState={{ disabled: desabilitado }}
      disabled={desabilitado}
      onPress={aoTocar}
      style={({ pressed }) => [
        estilos.botao,
        variante === 'link' && estilos.link,
        variante === 'perigo' && [estilos.perigo, { borderColor: cores.texto }],
        {
          backgroundColor: pressed ? cores.pressionada : cores.fundo,
          // Sem cor própria de pressionado, o toque aparece na opacidade.
          opacity: desabilitado ? 0.5 : pressed && cores.pressionada === cores.fundo ? 0.85 : 1,
        },
        !desabilitado && cores.sombra,
      ]}
    >
      <Text style={[estilos.rotulo, { color: cores.texto }]}>{visivel ?? rotulo}</Text>
    </Pressable>
  )
}

// Só o desenho de um botão, dentro de um cartão que já é um botão inteiro: dois alvos com o mesmo destino
// confundiriam o leitor de tela (RNF-21).
export function DesenhoDeBotao({
  rotulo,
  variante,
  testID,
}: Omit<Props, 'aoTocar' | 'desabilitado' | 'visivel' | 'doItem'>) {
  const cores = useCores(variante ?? 'principal')
  return (
    <View
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[estilos.botao, { backgroundColor: cores.fundo }, cores.sombra]}
    >
      <Text style={[estilos.rotulo, { color: cores.texto }]}>{rotulo}</Text>
    </View>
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
  perigo: { borderWidth: 1 },
  rotulo: { fontFamily: FONTES.textoForte, fontSize: 14, textAlign: 'center' },
})
