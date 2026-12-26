import { createContext, useContext, useMemo, useRef, type ReactNode } from 'react'

import { criarClientes, type ClienteDaApi } from './cliente'

interface Api {
  endereco: string
  aberta: ClienteDaApi
  logada: ClienteDaApi
  /** O token em uso, só em memória; a cópia durável fica no armazenamento seguro. */
  definirToken: (token: string | null) => void
  /** O token em uso, para quem encerra a sessão dele depois de tirá-lo da memória. */
  lerToken: () => string | null
  /** Quem trata o fim da sessão quando a API responde 401 numa rota logada. */
  aoNaoAutenticado: (tratar: () => void) => void
}

const Contexto = createContext<Api | null>(null)

export function ProvedorDaApi({
  endereco,
  fetch,
  children,
}: {
  endereco: string
  fetch?: (pedido: Request) => Promise<Response>
  children: ReactNode
}) {
  const token = useRef<string | null>(null)
  const tratarNaoAutenticado = useRef<() => void>(() => undefined)
  const api = useMemo<Api>(() => {
    const clientes = criarClientes({
      endereco,
      fetch,
      lerToken: () => token.current,
      aoNaoAutenticado: () => tratarNaoAutenticado.current(),
    })
    return {
      endereco,
      ...clientes,
      definirToken: (novo) => {
        token.current = novo
      },
      lerToken: () => token.current,
      aoNaoAutenticado: (tratar) => {
        tratarNaoAutenticado.current = tratar
      },
    }
  }, [endereco, fetch])
  return <Contexto.Provider value={api}>{children}</Contexto.Provider>
}

export function useApi(): Api {
  const api = useContext(Contexto)
  if (!api) throw new Error('useApi precisa estar dentro de ProvedorDaApi')
  return api
}
