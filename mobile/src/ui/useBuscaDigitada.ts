import { useEffect, useRef, useState } from 'react'

// A pausa depois da última letra, para a lista não ser consultada a cada tecla.
const PAUSA_MS = 400

// Os limites do parâmetro `busca` da API, contados sem os espaços das pontas.
const MINIMO = 2
export const MAXIMO_DA_BUSCA = 100

/** O que vai para a API: com menos letras que o mínimo, nada, e a lista fica inteira. */
export function buscaParaApi(texto: string): string {
  const aparado = texto.trim()
  return [...aparado].length < MINIMO ? '' : aparado
}

/**
 * O texto de uma busca: aparece na hora e só vira filtro depois da pausa na digitação. `preparar` diz o que
 * dele vai para a API, e o filtro só muda quando isso muda.
 */
export function useBuscaDigitada(
  aplicada: string,
  aoAplicar: (busca: string) => void,
  preparar: (texto: string) => string = buscaParaApi,
) {
  const [texto, definirTexto] = useState(aplicada)
  const atual = useRef({ aplicada, aoAplicar, preparar })
  atual.current = { aplicada, aoAplicar, preparar }

  useEffect(() => {
    const nova = atual.current.preparar(texto)
    if (nova === atual.current.aplicada) return
    const espera = setTimeout(() => atual.current.aoAplicar(nova), PAUSA_MS)
    return () => clearTimeout(espera)
  }, [texto])

  return [texto, definirTexto] as const
}
