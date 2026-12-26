import { useCallback, useRef, useState } from 'react'

/**
 * Para o que cria ou decide algo: enquanto um envio corre, os outros cliques são ignorados. O estado `enviando`
 * só vale no próximo desenho, para o botão; a referência segura o segundo clique que chega antes dele. A trava
 * solta quando o envio termina, com sucesso ou com falha.
 */
export function useTravaDeEnvio() {
  const ocupada = useRef(false)
  const [enviando, definirEnviando] = useState(false)

  const travar = useCallback(async (envio: () => Promise<unknown>): Promise<void> => {
    if (ocupada.current) return
    ocupada.current = true
    definirEnviando(true)
    try {
      await envio()
    } finally {
      ocupada.current = false
      definirEnviando(false)
    }
  }, [])

  return { enviando, travar }
}
