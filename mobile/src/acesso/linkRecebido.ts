// O link do site que o Android entregou ao app (App Links). O endereço nunca vai ao roteador, que o guardaria
// na rota: daqui sai só o token, e ele fica em memória até a entrada abrir o fluxo dele ou, com alguém na
// sessão, até o aviso aparecer (RNF-17).
import { useSyncExternalStore } from 'react'

import { lerAmbiente } from '@/config/ambiente'
import { validarConfiguracao } from '@/config/configuracao'

import { reconhecerLink, type LinkReconhecido } from './link'

const DO_SITE = /^https?:\/\//i
// O endereço inteiro, sem nada que separe um segundo link dentro dele. A barra invertida vale como barra em
// alguns leitores de endereço, e o servidor deixaria de ser o que está escrito aqui.
const ENDERECO = /^(https?:\/\/[^/?#\\\s]+)\/[^\\\s<>"'`]*$/i

let recebido: LinkReconhecido | null = null
const ouvintes = new Set<() => void>()

function guardar(link: LinkReconhecido | null): void {
  if (link === recebido) return
  recebido = link
  for (const avisar of ouvintes) avisar()
}

function doBuild(endereco: string): boolean {
  const configuracao = validarConfiguracao(lerAmbiente())
  const servidor = ENDERECO.exec(endereco)?.[1]
  return configuracao.valida && servidor?.toLowerCase() === configuracao.endereco.toLowerCase()
}

/**
 * Diz se o endereço é de um site, e portanto não é do roteador. Só o do build fica guardado, e só se o app o
 * trata: o filtro do Android já escolhe, mas outro app pode chamar este com o endereço que quiser.
 */
export function receberDoSite(endereco: string): boolean {
  if (!DO_SITE.test(endereco)) return false
  if (doBuild(endereco)) {
    const link = reconhecerLink(endereco)
    if (link) guardar(link)
  }
  return true
}

export const linkRecebido = () => recebido

export const descartarLinkRecebido = () => guardar(null)

function assinar(avisar: () => void): () => void {
  ouvintes.add(avisar)
  return () => {
    ouvintes.delete(avisar)
  }
}

export function useLinkRecebido(): LinkReconhecido | null {
  return useSyncExternalStore(assinar, linkRecebido)
}
