import type { FormEvent } from 'react'
import { PERGUNTA_DO_DESCARTE, useProtecao } from './saidaProtegida'
import { useConfirmacao } from './useConfirmacao'

/** O que um formulário conta a quem o abriu, para não ser descartado sem perguntar. */
export interface AvisosDoFormulario {
  /** Ponha no `onChange` do formulário. */
  aoPreencher: (evento: FormEvent) => void
  /** Para a mudança feita por botão, que não dispara o `onChange`. */
  mexeu: () => void
  /** Enquanto o envio corre, fechar não perde nada: a resposta aparece no quadro. */
  aoEnviar: (enviando: boolean) => void
}

/**
 * Pergunta antes de fechar ou trocar um formulário em que a pessoa já mexeu. Intacto, em envio ou já enviado
 * não tem o que perder. É a mesma pergunta do aplicativo, e a mesma de quando se sai da página.
 */
export function useDescarte() {
  const { aoPreencher, mexeu, aoEnviar, terminou, temOQuePerder } = useProtecao()
  const { pedirConfirmacao, dialogo } = useConfirmacao()

  /** Faz `seguir` já, ou depois de a pessoa aceitar perder o que preencheu. */
  function antesDeDescartar(seguir: () => void) {
    const descartar = () => {
      terminou()
      aoEnviar(false)
      seguir()
    }
    if (!temOQuePerder()) {
      descartar()
      return
    }
    pedirConfirmacao({ ...PERGUNTA_DO_DESCARTE, perigo: true, acao: async () => descartar() })
  }

  return { avisos: { aoPreencher, mexeu, aoEnviar } as AvisosDoFormulario, antesDeDescartar, terminou, dialogo }
}
