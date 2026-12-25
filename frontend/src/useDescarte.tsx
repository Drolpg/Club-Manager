import { useCallback, useRef } from 'react'
import { useConfirmacao } from './useConfirmacao'

/** O que um formulário conta a quem o abriu, para não ser descartado sem perguntar. */
export interface AvisosDoFormulario {
  /** Ponha no `onChange` do formulário. */
  aoPreencher: () => void
  /** Enquanto o envio corre, fechar não perde nada: a resposta aparece no quadro. */
  aoEnviar: (enviando: boolean) => void
}

/**
 * Pergunta antes de fechar ou trocar um formulário em que a pessoa já mexeu. Intacto, em envio ou já enviado
 * não tem o que perder. É a mesma pergunta do aplicativo.
 */
export function useDescarte() {
  const preenchido = useRef(false)
  const enviando = useRef(false)
  const { pedirConfirmacao, dialogo } = useConfirmacao()

  const aoPreencher = useCallback(() => {
    preenchido.current = true
  }, [])
  const aoEnviar = useCallback((agora: boolean) => {
    enviando.current = agora
  }, [])

  /** Faz `seguir` já, ou depois de a pessoa aceitar perder o que preencheu. */
  function antesDeDescartar(seguir: () => void) {
    const descartar = () => {
      preenchido.current = false
      enviando.current = false
      seguir()
    }
    if (!preenchido.current || enviando.current) {
      descartar()
      return
    }
    pedirConfirmacao({
      rotulo: 'Descartar',
      texto: 'Descartar o que você preencheu? Ainda não foi enviado e vai se perder.',
      perigo: true,
      acao: async () => descartar(),
    })
  }

  /** O formulário terminou: não há mais o que perder. */
  const terminou = useCallback(() => {
    preenchido.current = false
  }, [])

  return { avisos: { aoPreencher, aoEnviar } as AvisosDoFormulario, antesDeDescartar, terminou, dialogo }
}
