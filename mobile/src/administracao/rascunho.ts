import { usePergunta, usePerguntarAntesDeDescartar } from '@/envio/descarte'

/**
 * O que se digita numa tela de cadastro: o item novo, no alto, e a edição aberta numa linha. Sair com um dos
 * dois pergunta antes. Devolve o que abre outra edição no lugar da atual, que também pergunta.
 */
export function useRascunhoDaGestao({
  novo,
  edicao,
  ocupado,
}: {
  /** O item novo tem algo digitado. */
  novo: boolean
  /** A edição aberta mudou o item. */
  edicao: boolean
  ocupado: boolean
}): (abrirOutra: () => void) => void {
  usePerguntarAntesDeDescartar((novo || edicao) && !ocupado)
  const perguntar = usePergunta()
  return (abrirOutra) => perguntar(edicao, abrirOutra)
}
