// Rótulos e tons das situações, formas, ações e históricos do financeiro (catálogo em src/textos.ts).
import { TEXTOS } from '@/textos'

export type TomDeSituacao = 'neutro' | 'ok' | 'aviso' | 'erro' | 'marca'

// As cores são as do site. Em aberto dentro do prazo não pede nada de ninguém e fica neutro: com a cor do
// clube, num clube vermelho, parecia erro.
const TOM_DA_SITUACAO: Record<string, TomDeSituacao> = {
  ABERTA: 'neutro',
  EM_VALIDACAO: 'aviso',
  ATRASADA: 'erro',
  PAGA: 'ok',
  ISENTA: 'neutro',
  CANCELADA: 'erro',
  PERDOADA: 'neutro',
  RENEGOCIADA: 'neutro',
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

/** O dia da recorrência semanal: a API conta de 1 (segunda-feira) a 7 (domingo). */
export function nomeDoDiaDaSemana(dia: number): string {
  // O catálogo começa no domingo.
  return TEXTOS.calendario.diasDaSemana[dia % 7] ?? String(dia)
}

/** Quando a recorrência vence, em pedaços: "Semanal" e "sexta-feira", ou "Mensal" e "Dia 10". */
export function vencimentoDaRecorrencia(recorrencia: {
  periodicidade: string
  dia_vencimento: number
  mes_vencimento: number | null
}): string[] {
  const { periodicidade, dia_vencimento: dia, mes_vencimento: mes } = recorrencia
  const nome = textoDaPeriodicidade(periodicidade)
  if (periodicidade === 'SEMANAL') return [nome, nomeDoDiaDaSemana(dia)]
  return [nome, TEXTOS.diaDoVencimento(dia), ...(mes === null ? [] : [TEXTOS.mesDoVencimento(mes)])]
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

// Saídas, estornos e lançamentos: só troca de texto e de cor; nada decide pela situação (RNF-16).
const TOM_DA_SITUACAO_DA_SAIDA: Record<string, TomDeSituacao> = {
  AGUARDANDO_ENVIO: 'marca',
  RECURSO_ENVIADO: 'aviso',
  EM_CONFERENCIA: 'aviso',
  LIQUIDADA: 'ok',
  CANCELADA: 'erro',
  ESTORNADA: 'erro',
}

export function tomDaSituacaoDaSaida(situacao: string): TomDeSituacao {
  return TOM_DA_SITUACAO_DA_SAIDA[situacao] ?? 'neutro'
}

export function textoDaSituacaoDaSaida(situacao: string): string {
  return TEXTOS.situacoesDaSaida[situacao] ?? situacao
}

export function textoDaAcaoDaSaida(acao: string): string {
  return TEXTOS.acoesDaSaida[acao] ?? acao
}

export function textoDaAcaoNoHistoricoDaSaida(acao: string): string {
  return TEXTOS.acoesDoHistoricoSaida[acao] ?? acao
}

export function textoDaSituacaoDaPrestacao(situacao: string): string {
  return TEXTOS.situacoesDaPrestacao[situacao] ?? situacao
}

export function textoDaSituacaoDoComplemento(situacao: string): string {
  return TEXTOS.situacoesDoComplemento[situacao] ?? situacao
}

export function textoDoAlvoDoEstorno(alvo: string): string {
  return TEXTOS.alvosDoEstorno[alvo] ?? alvo
}

export function textoDoTipoDoLancamento(tipo: string, subtipo: string | null): string {
  const texto = TEXTOS.tiposDoLancamento[tipo] ?? tipo
  return subtipo === 'DEVOLUCAO' ? TEXTOS.tipoComDevolucao(texto) : texto
}

const TOM_DO_ESTADO_DO_LANCAMENTO: Record<string, TomDeSituacao> = {
  EM_ABERTO: 'neutro',
  EM_VALIDACAO: 'aviso',
  REALIZADO: 'ok',
  ENCERRADO_SEM_VALOR: 'neutro',
  ESTORNADO: 'erro',
}

export function textoDoEstadoDoLancamento(estado: string): string {
  return TEXTOS.estadosDoLancamento[estado] ?? estado
}

export function tomDoEstadoDoLancamento(estado: string): TomDeSituacao {
  return TOM_DO_ESTADO_DO_LANCAMENTO[estado] ?? 'neutro'
}
