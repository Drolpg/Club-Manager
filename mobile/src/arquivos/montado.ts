import { useEffect, useRef, type RefObject } from 'react'

/**
 * Diz se o componente ainda está na tela. Quem espera um arquivo ficar pronto confere antes de usá-lo: o que
 * chega depois da saída é apagado, porque a limpeza do desmonte já passou (RNF-17, ADR-025).
 */
export function useMontado(): RefObject<boolean> {
  const montado = useRef(true)
  useEffect(() => {
    montado.current = true
    return () => {
      montado.current = false
    }
  }, [])
  return montado
}
