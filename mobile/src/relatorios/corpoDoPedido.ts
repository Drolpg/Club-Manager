// O que foi digitado vira os parâmetros do pedido, na forma que a API informa para o tipo.
// Só se troca a forma do texto: quem valida período e parâmetro é a API (RNF-16).
import { dataParaApi, mesDigitadoParaApi } from '@/formatos/data'

export const FORMAS = ['PERIODO', 'PERIODO_E_PENDENTES', 'MESES', 'NENHUM'] as const

export type Forma = (typeof FORMAS)[number]

export interface Rascunho {
  mes: string
  de: string
  ate: string
  soPendentes: boolean
}

export const RASCUNHO_VAZIO: Rascunho = { mes: '', de: '', ate: '', soPendentes: false }

export const formaConhecida = (forma: string): forma is Forma => (FORMAS as readonly string[]).includes(forma)

// Com o mês preenchido, só ele vale.
function periodo({ mes, de, ate }: Rascunho): Record<string, string> {
  if (mes.trim()) return { mes: mesDigitadoParaApi(mes) }
  return { de: dataParaApi(de), ate: dataParaApi(ate) }
}

export function corpoDoPedido(forma: Forma, rascunho: Rascunho): Record<string, unknown> {
  switch (forma) {
    case 'PERIODO':
      return periodo(rascunho)
    case 'PERIODO_E_PENDENTES':
      return { ...periodo(rascunho), so_pendentes: rascunho.soPendentes }
    case 'MESES':
      return { de: mesDigitadoParaApi(rascunho.de), ate: mesDigitadoParaApi(rascunho.ate) }
    case 'NENHUM':
      return {}
  }
}
