// Rótulos e tons das situações, formas, ações e históricos do financeiro (catálogo em src/textos.ts).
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

const TOM_DA_SITUACAO_DA_ENTRADA: Record<string, TomDeSituacao> = {
  EM_VALIDACAO: 'aviso',
  VALIDADA: 'ok',
  REJEITADA: 'erro',
  ESTORNADA: 'erro',
}

export function tomDaSituacaoDaEntrada(situacao: string): TomDeSituacao {
  return TOM_DA_SITUACAO_DA_ENTRADA[situacao] ?? 'neutro'
}

export function textoDaSituacaoDaEntrada(situacao: string): string {
  return TEXTOS.situacoesDaEntrada[situacao] ?? situacao
}

export function textoDaAcaoDaEntrada(acao: string): string {
  return TEXTOS.acoesDaEntrada[acao] ?? acao
}

export function textoDaAcaoNoHistoricoEntrada(acao: string): string {
  return TEXTOS.acoesDoHistoricoEntrada[acao] ?? acao
}

export function textoDaPeriodicidade(periodicidade: string): string {
  return TEXTOS.periodicidades[periodicidade] ?? periodicidade
}

export function textoDaAcaoNoHistoricoRecorrencia(acao: string): string {
  return TEXTOS.acoesDoHistoricoRecorrencia[acao] ?? acao
}

export function tomDaSituacaoDaSuspensao(situacao: string): TomDeSituacao {
  return situacao === 'VIGENTE' ? 'aviso' : 'neutro'
}

export function textoDaSituacaoDaSuspensao(situacao: string): string {
  return TEXTOS.situacoesDaSuspensao[situacao] ?? situacao
}

export function textoDaAcaoNoHistoricoSuspensao(acao: string): string {
  return TEXTOS.acoesDoHistoricoSuspensao[acao] ?? acao
}
