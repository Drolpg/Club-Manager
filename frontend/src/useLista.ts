import { useCallback, useEffect, useState } from 'react'
import { useOrdemDasRespostas } from './useOrdemDasRespostas'

/** Carrega uma lista da API e permite recarregar depois de uma ação. */
export function useLista<T>(carregar: () => Promise<T[]>) {
  const [itens, definirItens] = useState<T[]>([])
  const [erro, definirErro] = useState<unknown>(null)
  const pedir = useOrdemDasRespostas()
  const recarregar = useCallback(() => {
    const ehAtual = pedir()
    carregar()
      .then((novos) => ehAtual() && definirItens(novos))
      .catch((falha: unknown) => ehAtual() && definirErro(falha))
  }, [carregar, pedir])
  useEffect(recarregar, [recarregar])
  return { itens, erro, definirErro, recarregar }
}
