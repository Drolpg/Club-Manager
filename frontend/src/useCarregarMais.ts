import { useEffect, useRef, useState } from 'react'
import { useTravaDeEnvio } from './useTravaDeEnvio'

/**
 * O "Carregar mais" de uma lista com filtros. O clique duplo pede a página uma vez só, e a página que chega
 * depois de a `consulta` mudar (filtro, fila ou recarga) é descartada: é de outra lista. A `falha` é a do último
 * pedido desta consulta, para o `MaisDaLista` mostrar junto do botão.
 */
export function useCarregarMais(consulta: string) {
  const { enviando, travar } = useTravaDeEnvio()
  const [falhou, definirFalhou] = useState<{ consulta: string; falha: unknown } | null>(null)
  const atual = useRef(consulta)
  useEffect(() => {
    atual.current = consulta
  }, [consulta])

  function carregarMais<T>(buscar: () => Promise<T>, aoChegar: (pagina: T) => void) {
    void travar(async () => {
      definirFalhou(null)
      try {
        const pagina = await buscar()
        if (atual.current === consulta) aoChegar(pagina)
      } catch (falha) {
        if (atual.current === consulta) definirFalhou({ consulta, falha })
      }
    })
  }

  return {
    carregando: enviando,
    falha: falhou?.consulta === consulta ? falhou.falha : null,
    carregarMais,
  }
}
