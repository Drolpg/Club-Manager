import { createContext, useContext, useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation } from 'react-router'

/** Quantos itens havia e onde a tela estava, por visita. Só na memória, e some com a moldura, ao sair. */
export type Lugares = Map<string, { itens: number; y: number }>

export const ProvedorDeLugares = createContext<Lugares | null>(null)

/** O que a pessoa faz para sair de onde está. */
const GESTOS = ['wheel', 'touchmove', 'keydown', 'mousedown']

/**
 * Ao voltar a uma lista, pede de novo as páginas que estavam na tela e rola até onde a pessoa estava. Os
 * itens vêm da API, e não da memória: o que mudou no detalhe aparece. Entrar pelo menu ou trocar o filtro
 * começa do alto. Se a pessoa mexe na tela antes de as páginas chegarem, ela fica onde a pessoa está.
 */
export function useLugarNaLista({
  itens,
  temMais,
  carregando,
  carregarSeguinte,
  pronta = true,
}: {
  itens: number
  temMais: boolean
  carregando: boolean
  carregarSeguinte: () => void
  /** Falso enquanto o que fica acima da lista não chegou: rolar antes erraria o lugar. */
  pronta?: boolean
}) {
  const { key } = useLocation()
  const lugares = useContext(ProvedorDeLugares)
  // A visita que falta retomar; `null` depois disso.
  const aRetomar = useRef(lugares?.has(key) ? { chave: key, ...lugares.get(key)! } : null)
  const pedidoCom = useRef(0)

  useEffect(() => {
    const falta = aRetomar.current
    if (!falta || carregando || !pronta || itens === 0) return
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
    const desistir = () => {
      aRetomar.current = null
    }
    GESTOS.forEach((gesto) => window.addEventListener(gesto, desistir, { passive: true }))
    return () => GESTOS.forEach((gesto) => window.removeEventListener(gesto, desistir))
  }, [])

  // A limpeza vem antes de a tela seguinte aparecer: se ela for curta, o navegador rola, e o lugar guardado
  // se perderia.
  useLayoutEffect(() => {
    if (!lugares || itens === 0) return
    const guardar = () => {
      if (!aRetomar.current) lugares.set(key, { itens, y: window.scrollY })
    }
    const aoRolar = () => {
      // Ao voltar, quem rola é a retomada: a rolagem do próprio navegador às vezes chegava por último.
      window.history.scrollRestoration = 'manual'
      guardar()
    }
    guardar()
    window.addEventListener('scroll', aoRolar, { passive: true })
    return () => window.removeEventListener('scroll', aoRolar)
  }, [lugares, key, itens])

  // A escolha vale por entrada do histórico, e a nova herda: fora da lista, volta a ser a do navegador.
  useLayoutEffect(
    () => () => {
      window.history.scrollRestoration = 'auto'
    },
    [],
  )
}
