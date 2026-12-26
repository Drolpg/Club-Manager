import { useFocusEffect, useNavigation } from 'expo-router'
import { useCallback, useRef } from 'react'

/**
 * Para a navegação que não nasce de um toque: o fim de um envio, uma leitura que chega, um acesso que a API
 * tirou. Com as abas, a tela segue viva enquanto a pessoa está em outra; navegar dali a arrancaria de onde
 * está. A navegação espera a tela voltar ao foco, e some com ela se a pessoa já saiu.
 */
export function useNavegarNoFoco(): (navegar: () => void) => void {
  const navegacao = useNavigation()
  const espera = useRef<(() => void) | null>(null)

  useFocusEffect(
    useCallback(() => {
      const navegar = espera.current
      espera.current = null
      navegar?.()
    }, []),
  )

  return useCallback(
    (navegar) => {
      if (navegacao.isFocused()) navegar()
      else espera.current = navegar
    },
    [navegacao],
  )
}
