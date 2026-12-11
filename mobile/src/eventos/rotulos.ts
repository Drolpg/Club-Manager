// Os códigos que a API devolve nos eventos, com os textos do catálogo; sem texto, o próprio código.
import { TEXTOS } from '@/textos'

export function textoDaSituacaoDoEvento(situacao: string): string {
  return TEXTOS.situacoesDoEvento[situacao] ?? situacao
}

export function textoDaAcaoNoEvento(acao: string): string {
  return TEXTOS.acoesDoHistoricoEvento[acao] ?? acao
}

export type Tom = 'neutro' | 'ok' | 'aviso' | 'erro' | 'marca'

// A cor do selo de cada situação do evento. Só apresentação: a situação vem da API.
const TOM_DA_SITUACAO: Record<string, Tom> = {
  EM_APROVACAO: 'marca',
  PUBLICADO: 'ok',
  REALIZADO: 'ok',
  RECUSADO: 'erro',
  CANCELADO: 'erro',
}

export function tomDaSituacaoDoEvento(situacao: string): Tom {
  return TOM_DA_SITUACAO[situacao] ?? 'neutro'
}
