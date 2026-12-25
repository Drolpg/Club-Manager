import { useIsFocused } from 'expo-router'
import { useEffect, useRef } from 'react'
import { AccessibilityInfo } from 'react-native'

import { Texto } from './Texto'

// No lugar do formulário de uma ação que a API deixou de oferecer: a pessoa precisa saber por que ele sumiu.
// O anúncio não depende de o texto estar à vista, como dependeria a região viva, desligada aqui para ele não
// ser dito duas vezes. Com a pessoa em outra tela, espera ela voltar.
export function AcaoNaoVale({ texto }: { texto: string }) {
  const emFoco = useIsFocused()
  const anunciado = useRef(false)
  useEffect(() => {
    if (!emFoco || anunciado.current) return
    anunciado.current = true
    AccessibilityInfo.announceForAccessibility(texto)
  }, [emFoco, texto])
  return (
    <Texto variante="erro" accessibilityRole="alert" accessibilityLiveRegion="none">
      {texto}
    </Texto>
  )
}
