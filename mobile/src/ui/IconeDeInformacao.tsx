import Ionicons from '@expo/vector-icons/Ionicons'
import { useCallback, useRef, useState, type ReactNode } from 'react'
import { Keyboard, Pressable, StyleSheet, View, type HostInstance } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import type { Tema } from '@/marca/tema'
import { TEXTOS } from '@/textos'

import { ALVO_MINIMO, Botao } from './Botao'
import { Quadro, useFocoDeVolta } from './Quadro'
import { Texto } from './Texto'

/** O nome do campo e o que ele quer dizer, do catálogo de textos. */
export interface Explicacao {
  campo: string
  texto: string
}

interface Props {
  informacao: Explicacao
  cor?: keyof Tema
}

/** O "i" ao lado de um nome que não basta: pequeno na vista, com o alvo de sempre. Tocar mostra o texto. */
export function IconeDeInformacao({ informacao, cor = 'textoSuave' }: Props) {
  const { campo, texto } = informacao
  const { tema } = useMarca()
  const [aberto, definirAberto] = useState(false)
  const icone = useRef<HostInstance>(null)
  const fechar = useCallback(() => definirAberto(false), [])
  useFocoDeVolta(aberto, icone)
  return (
    <>
      <Pressable
        ref={icone}
        accessibilityRole="button"
        accessibilityLabel={TEXTOS.explicacoes.oQueE(campo)}
        onPress={() => {
          // Com um campo em foco, o teclado ficaria aberto por trás do quadro.
          Keyboard.dismiss()
          definirAberto(true)
        }}
        style={estilos.alvo}
      >
        <Ionicons name="information-circle-outline" size={18} color={tema[cor]} />
      </Pressable>
      {aberto && (
        <Quadro testID="informacao" aoFechar={fechar} fechaPorFora>
          {(primeiro) => (
            <>
              <View
                ref={primeiro}
                accessible
                accessibilityLabel={`${campo}. ${texto}`}
                style={estilos.explicacao}
              >
                <Texto variante="subtitulo">{campo}</Texto>
                <Texto>{texto}</Texto>
              </View>
              <Botao rotulo={TEXTOS.entendi} variante="secundario" aoTocar={fechar} />
            </>
          )}
        </Quadro>
      )}
    </>
  )
}

interface PropsComInformacao extends Partial<Props> {
  /** O que está ao lado se toca: ocupa a linha toda, e o ícone vai para a ponta. */
  linhaInteira?: boolean
  children: ReactNode
}

/** Um nome com o ícone ao lado, quando há o que explicar. O ícone fica fora do nome. */
export function ComInformacao({ informacao, cor, linhaInteira = false, children }: PropsComInformacao) {
  if (!informacao) return children
  return (
    <View style={estilos.linha}>
      <View style={linhaInteira ? estilos.linhaInteira : estilos.nome}>{children}</View>
      <IconeDeInformacao informacao={informacao} cor={cor} />
    </View>
  )
}

const estilos = StyleSheet.create({
  alvo: { minHeight: ALVO_MINIMO, minWidth: ALVO_MINIMO, alignItems: 'center', justifyContent: 'center' },
  explicacao: { gap: 8, padding: 7 },
  linha: { flexDirection: 'row', alignItems: 'center' },
  nome: { flexShrink: 1 },
  linhaInteira: { flex: 1 },
})
