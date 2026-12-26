import { useCallback, useEffect, useState } from 'react'

export interface Opcoes<T> {
  /** `null` até chegarem. */
  dados: T | null
  falha: unknown
  tentarDeNovo: () => void
}

/** As opções de um formulário ou de um filtro. Com `null` no lugar de `buscar`, nada é pedido à API. */
export function useOpcoes<T>(buscar: (() => Promise<T>) | null): Opcoes<T> {
  const [dados, definirDados] = useState<T | null>(null)
  const [falha, definirFalha] = useState<unknown>(null)
  const [tentativa, definirTentativa] = useState(0)

  useEffect(() => {
    if (!buscar) return
    let vivo = true
    buscar()
      .then((lidos) => vivo && definirDados(() => lidos))
      .catch((motivo: unknown) => vivo && definirFalha(motivo))
    return () => {
      vivo = false
    }
  }, [buscar, tentativa])

  const tentarDeNovo = useCallback(() => {
    definirFalha(null)
    definirTentativa((atual) => atual + 1)
  }, [])
  return { dados, falha, tentarDeNovo }
}
