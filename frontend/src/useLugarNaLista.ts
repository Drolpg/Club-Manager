import { createContext, useContext, useEffect, useRef } from 'react'
import { useLocation } from 'react-router'

/** Quantos itens havia e onde a tela estava, por visita. Só na memória, e some com a moldura, ao sair. */
export type Lugares = Map<string, { itens: number; y: number }>

export const ProvedorDeLugares = createContext<Lugares | null>(null)

/**
 * Ao voltar a uma lista, pede de novo as páginas que estavam na tela e rola até onde a pessoa estava. Os itens vêm
 * da API, e não da memória: o que mudou no detalhe aparece. Entrar pelo menu ou trocar o filtro começa do alto.
 */
export function useLugarNaLista({
  itens,
  temMais,
  carregando,
  carregarSeguinte,
}: {
  itens: number
  temMais: boolean
  carregando: boolean
  carregarSeguinte: () => void
}) {
  const { key } = useLocation()
  const lugares = useContext(ProvedorDeLugares)
  // A visita que falta retomar; `null` depois disso.
  const aRetomar = useRef(lugares?.has(key) ? { chave: key, ...lugares.get(key)! } : null)
  const pedidoCom = useRef(0)

  useEffect(() => {
    const falta = aRetomar.current
    if (!falta || carregando || itens === 0) return
    if (falta.chave === key && itens < falta.itens && temMais && pedidoCom.current !== itens) {
      // Se a página falhar, `itens` não muda, e ela não é pedida de novo.
      pedidoCom.current = itens
      carregarSeguinte()
      return
    }
    aRetomar.current = null
    if (falta.chave === key && falta.y > 0) window.scrollTo(0, falta.y)
  })

  useEffect(() => {
    if (!lugares || itens === 0) return
    const guardar = () => {
      if (!aRetomar.current) lugares.set(key, { itens, y: window.scrollY })
    }
    guardar()
    window.addEventListener('scroll', guardar, { passive: true })
    return () => window.removeEventListener('scroll', guardar)
  }, [lugares, key, itens])
}
