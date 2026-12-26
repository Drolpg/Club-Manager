import { useIsFocused } from 'expo-router'
import { useEffect, useRef } from 'react'
import { AccessibilityInfo, type TextProps } from 'react-native'

import { Texto } from './Texto'

type Props = Omit<TextProps, 'children'> & { texto: string }

// O que deu certo, à vista e no leitor de tela, dito uma vez. Com a pessoa em outra tela, espera ela voltar.
export function Confirmacao({ texto, ...resto }: Props) {
  const emFoco = useIsFocused()
  const dita = useRef<string | null>(null)

  useEffect(() => {
    if (!emFoco || dita.current === texto) return
    dita.current = texto
    AccessibilityInfo.announceForAccessibility(texto)
  }, [emFoco, texto])

  return (
    <Texto variante="forte" {...resto}>
      {texto}
    </Texto>
  )
}
