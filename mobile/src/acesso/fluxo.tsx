// O estado do fluxo de acesso fora da sessão: o link reconhecido e o e-mail informado no cadastro. Fica só
// em memória, montado no grupo de telas do fluxo: nunca vai para rota, parâmetro de navegação, cache,
// armazenamento, log ou URL (RNF-17, ADR-023). Quando o grupo sai da pilha, tudo some com ele.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

import type { LinkReconhecido, TipoDeLink } from './link'
import { descartarLinkRecebido, linkRecebido } from './linkRecebido'

interface Fluxo {
  link: LinkReconhecido | null
  abrir: (link: LinkReconhecido) => void
  /** Tira o link da memória. */
  descartar: () => void
  /** O e-mail mostrado em "Verifique seu e-mail". */
  emailInformado: string | null
  informarEmail: (email: string | null) => void
}

const Contexto = createContext<Fluxo | null>(null)

export function ProvedorDoFluxo({ children }: { children: ReactNode }) {
  // O link tocado fora do app abre o grupo já com ele, e passa a existir só aqui.
  const [link, definirLink] = useState<LinkReconhecido | null>(linkRecebido)
  useEffect(descartarLinkRecebido, [])
  const [emailInformado, informarEmail] = useState<string | null>(null)
  const descartar = useCallback(() => definirLink(null), [])
  const valor = useMemo<Fluxo>(
    () => ({ link, abrir: definirLink, descartar, emailInformado, informarEmail }),
    [link, descartar, emailInformado],
  )
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}

export function useFluxo(): Fluxo {
  const fluxo = useContext(Contexto)
  if (!fluxo) throw new Error('useFluxo precisa estar dentro de ProvedorDoFluxo')
  return fluxo
}

/** O token do link em memória, só se o link for do tipo pedido. */
export function useTokenDo(tipo: TipoDeLink): string | null {
  const { link } = useFluxo()
  return link?.tipo === tipo ? link.token : null
}
