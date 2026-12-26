import { useEffect, useState } from 'react'
import { Keyboard } from 'react-native'

export function useTecladoAberto(): boolean {
  const [aberto, definirAberto] = useState(false)
  useEffect(() => {
    const avisos = [
      Keyboard.addListener('keyboardDidShow', () => definirAberto(true)),
      Keyboard.addListener('keyboardDidHide', () => definirAberto(false)),
    ]
    return () => avisos.forEach((aviso) => aviso.remove())
  }, [])
  return aberto
}
