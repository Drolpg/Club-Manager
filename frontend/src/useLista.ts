import { useCallback, useEffect, useState } from 'react'
import { useOrdemDasRespostas } from './useOrdemDasRespostas'

/**
 * Carrega uma lista da API e permite recarregar depois de uma ação. `pronta` diz se os itens já são os de
 * `carregar`: com filtro, ele muda, e a lista anterior fica na tela até a nova chegar. O erro da carga sai
 * quando a lista carrega; o da ação, que a tela põe com `definirErro`, só sai por ela.
 */
export function useLista<T>(carregar: () => Promise<T[]>) {
  const [itens, definirItens] = useState<T[]>([])
  const [lida, definirLida] = useState<(() => Promise<T[]>) | null>(null)
  const [erroDaCarga, definirErroDaCarga] = useState<unknown>(null)
  const [erro, definirErro] = useState<unknown>(null)
  const pedir = useOrdemDasRespostas()
  const recarregar = useCallback(() => {
    const ehAtual = pedir()
    carregar()
      .then((novos) => {
        if (!ehAtual()) return
        definirItens(novos)
        definirLida(() => carregar)
        definirErroDaCarga(null)
      })
      .catch((falha: unknown) => ehAtual() && definirErroDaCarga(falha))
  }, [carregar, pedir])
  useEffect(recarregar, [recarregar])
  return { itens, pronta: lida === carregar, erro: erro ?? erroDaCarga, definirErro, recarregar }
}
