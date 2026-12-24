import { useCallback, useRef } from 'react'

/**
 * Para o que pode ser pedido de novo antes de a resposta chegar. Chame ao pedir; a função devolvida, chamada
 * quando a resposta chega, diz se ela ainda vale: a que termina depois de uma mais nova é descartada, e a que
 * nunca responde não segura as outras. É a mesma regra do `useDetalhe`.
 */
export function useOrdemDasRespostas() {
  const ultimaPedida = useRef(0)
  const ultimaTerminada = useRef(0)

  return useCallback(() => {
    ultimaPedida.current += 1
    const vez = ultimaPedida.current
    return () => {
      if (vez < ultimaTerminada.current) return false
      ultimaTerminada.current = vez
      return true
    }
  }, [])
}
