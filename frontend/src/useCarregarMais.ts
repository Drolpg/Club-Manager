import { useEffect, useRef } from 'react'
import { useTravaDeEnvio } from './useTravaDeEnvio'

/**
 * O "Carregar mais" de uma lista com filtros. O clique duplo pede a página uma vez só, e a página que chega
 * depois de a `consulta` mudar (filtro, fila ou recarga) é descartada: é de outra lista.
 */
export function useCarregarMais(consulta: string) {
  const { enviando, travar } = useTravaDeEnvio()
  const atual = useRef(consulta)
  useEffect(() => {
    atual.current = consulta
  }, [consulta])

  function carregarMais<T>(
    buscar: () => Promise<T>,
    aoChegar: (pagina: T) => void,
    aoFalhar: (falha: unknown) => void,
  ) {
    void travar(async () => {
      try {
        const pagina = await buscar()
        if (atual.current === consulta) aoChegar(pagina)
      } catch (falha) {
        if (atual.current === consulta) aoFalhar(falha)
      }
    })
  }

  return { carregando: enviando, carregarMais }
}
