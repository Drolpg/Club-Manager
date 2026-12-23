// O estado "enviando" só vale no próximo desenho: a referência segura o segundo toque que chega antes dele.
import { useRef } from 'react'

/**
 * Para o que cria ou move dinheiro, decide uma solicitação ou guarda uma versão nova: enquanto um envio
 * corre, os outros toques são ignorados. A trava solta quando ele termina, com sucesso ou com falha.
 */
export function useTravaDeEnvio(): (envio: () => Promise<unknown>) => Promise<void> {
  const enviando = useRef(false)

  return async (envio) => {
    if (enviando.current) return
    enviando.current = true
    try {
      await envio()
    } finally {
      enviando.current = false
    }
  }
}
