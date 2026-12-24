// Os códigos que a API devolve, com os textos do catálogo; sem texto, o próprio código, como o site.
import { TEXTOS } from '@/textos'

export type Tom = 'neutro' | 'ok' | 'aviso' | 'erro' | 'marca'

export function textoDaSituacao(situacao: string): string {
  return TEXTOS.situacoesDaSolicitacao[situacao] ?? situacao
}

export function textoDaDecisao(tipo: string): string {
  return TEXTOS.decisoesDaSolicitacao[tipo] ?? tipo
}

export function textoDaAcaoNoHistorico(acao: string): string {
  return TEXTOS.acoesDoHistorico[acao] ?? acao
}

// A cor do selo de cada situação, a do modelo aprovado. Só apresentação: a situação vem da API.
const TOM_DA_SITUACAO: Record<string, Tom> = {
  APROVADA: 'ok',
  EM_ANALISE: 'aviso',
  CONTESTADA: 'aviso',
  RECUSADA: 'erro',
  CANCELADA: 'erro',
  RETIRADA: 'erro',
}

export function tomDaSituacao(situacao: string): Tom {
  return TOM_DA_SITUACAO[situacao] ?? 'neutro'
}
