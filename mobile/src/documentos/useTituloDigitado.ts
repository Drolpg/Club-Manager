import { useEffect, useRef, useState } from 'react'

// A pausa depois da última letra, para a lista não ser consultada a cada tecla.
const PAUSA_MS = 400

/** O texto da busca por título: aparece na hora e só vira filtro depois da pausa na digitação. */
export function useTituloDigitado(aplicado: string, aoAplicar: (titulo: string) => void) {
  const [texto, definirTexto] = useState(aplicado)
  const atual = useRef({ aplicado, aoAplicar })
  atual.current = { aplicado, aoAplicar }

  useEffect(() => {
    if (texto === atual.current.aplicado) return
    const espera = setTimeout(() => atual.current.aoAplicar(texto), PAUSA_MS)
    return () => clearTimeout(espera)
  }, [texto])

  return [texto, definirTexto] as const
}
