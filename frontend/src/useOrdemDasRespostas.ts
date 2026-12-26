import { useCallback, useRef } from 'react'

/**
 * Para o que pode ser pedido de novo antes de a resposta chegar. Chame ao pedir; a função devolvida, chamada
 * quando a resposta chega, diz se ela ainda vale: a que termina depois de uma mais nova é descartada, e a que
 * nunca responde não segura as outras. É a mesma regra do `useDetalhe`.
 *
 * Quando a lista e o detalhe trazem o mesmo registro, passe o `id` dele: a ordem vale para cada registro, e a
 * resposta de um não descarta a de outro.
 */
export function useOrdemDasRespostas() {
  const ultimaPedida = useRef(0)
  const ultimaTerminada = useRef(new Map<string, number>())

  return useCallback(() => {
    ultimaPedida.current += 1
    const vez = ultimaPedida.current
    return (id = '') => {
      if (vez < (ultimaTerminada.current.get(id) ?? 0)) return false
      ultimaTerminada.current.set(id, vez)
      return true
    }
  }, [])
}
