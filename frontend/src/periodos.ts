import type { Opcao } from './ui'

export type PeriodoEmMeses = 'ESTE_ANO' | 'ULTIMOS_12_MESES'
export type PeriodoPronto = PeriodoEmMeses | 'ULTIMOS_7_DIAS' | 'ESTE_MES' | 'MES_PASSADO'

/** No relatório que compara mês a mês, um mês só não diz nada. */
export const PERIODOS_EM_MESES: readonly Opcao<PeriodoEmMeses>[] = [
  { valor: 'ESTE_ANO', rotulo: 'Este ano' },
  { valor: 'ULTIMOS_12_MESES', rotulo: 'Últimos 12 meses' },
]

export const PERIODOS_EM_DIAS: readonly Opcao<PeriodoPronto>[] = [
  { valor: 'ULTIMOS_7_DIAS', rotulo: 'Últimos 7 dias' },
  { valor: 'ESTE_MES', rotulo: 'Este mês' },
  { valor: 'MES_PASSADO', rotulo: 'Mês passado' },
  ...PERIODOS_EM_MESES,
]

/** O dia em "2026-11-27". Mês e dia fora da faixa andam no calendário: o dia 0 é o último do mês anterior. */
const dia = (ano: number, mes: number, numero: number) =>
  new Date(Date.UTC(ano, mes - 1, numero)).toISOString().slice(0, 10)

/**
 * De quando a quando vai o período, visto do dia `hoje`, como no aplicativo. "Este mês" e "Este ano" vão até o
 * fim deles, para entrar o que já tem data marcada: a API aceita o fim depois de hoje, e só o começo não.
 */
export function periodoPronto(periodo: PeriodoPronto, hoje: string): { de: string; ate: string } {
  const [ano, mes, numero] = hoje.split('-').map(Number)
  switch (periodo) {
    case 'ULTIMOS_7_DIAS':
      return { de: dia(ano, mes, numero - 6), ate: hoje }
    case 'ESTE_MES':
      return { de: dia(ano, mes, 1), ate: dia(ano, mes + 1, 0) }
    case 'MES_PASSADO':
      return { de: dia(ano, mes - 1, 1), ate: dia(ano, mes, 0) }
    case 'ESTE_ANO':
      return { de: dia(ano, 1, 1), ate: dia(ano, 12, 31) }
    case 'ULTIMOS_12_MESES': {
      // Em 29/02, o mesmo dia do ano anterior é o 28: sem o limite, o período perderia o 1º de março.
      const ultimoDoMes = Number(dia(ano - 1, mes + 1, 0).slice(8))
      return { de: dia(ano - 1, mes, Math.min(numero, ultimoDoMes) + 1), ate: hoje }
    }
  }
}

/** O mesmo em meses inteiros ("2026-11"), contando o mês de hoje. */
export function mesesProntos(periodo: PeriodoEmMeses, hoje: string): { de: string; ate: string } {
  if (periodo === 'ULTIMOS_12_MESES') {
    const [ano, mes] = hoje.split('-').map(Number)
    return { de: dia(ano, mes - 11, 1).slice(0, 7), ate: hoje.slice(0, 7) }
  }
  const { de, ate } = periodoPronto(periodo, hoje)
  return { de: de.slice(0, 7), ate: ate.slice(0, 7) }
}
