// Rótulos e tons das situações, formas, ações e histórico das cobranças (catálogo em src/textos.ts).
import { TEXTOS } from '@/textos'

export type TomDeSituacao = 'neutro' | 'ok' | 'aviso' | 'erro' | 'marca'

const TOM_DA_SITUACAO: Record<string, TomDeSituacao> = {
  ABERTA: 'marca',
  EM_VALIDACAO: 'aviso',
  ATRASADA: 'erro',
  PAGA: 'ok',
  ISENTA: 'neutro',
  CANCELADA: 'neutro',
  PERDOADA: 'neutro',
  RENEGOCIADA: 'aviso',
  ESTORNADA: 'erro',
}

export function tomDaSituacaoDaCobranca(situacao: string): TomDeSituacao {
  return TOM_DA_SITUACAO[situacao] ?? 'neutro'
}

export function textoDaSituacaoDaCobranca(situacao: string): string {
  return TEXTOS.situacoesDaCobranca[situacao] ?? situacao
}

export function textoDaFormaDePagamento(forma: string): string {
  if (forma === 'COMPROVANTE') return TEXTOS.formaComprovante
  if (forma === 'EM_MAO') return TEXTOS.formaEmMao
  return forma
}

export function textoDaSituacaoDoPagamento(situacao: string): string {
  return TEXTOS.situacoesDoPagamento[situacao] ?? situacao
}

export function textoDaSituacaoDoQuestionamento(situacao: string): string {
  return TEXTOS.situacoesDoQuestionamento[situacao] ?? situacao
}

export function textoDaDecisaoDoQuestionamento(decisao: string): string {
  return TEXTOS.decisoesDoQuestionamento[decisao] ?? decisao
}

export function textoDaAcaoDaCobranca(acao: string): string {
  return TEXTOS.acoesDaCobranca[acao] ?? acao
}

export function textoDaAcaoNoHistoricoCobranca(acao: string): string {
  return TEXTOS.acoesDoHistoricoCobranca[acao] ?? acao
}
