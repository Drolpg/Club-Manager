// Os períodos prontos, pelo dia do aparelho. As contas são em UTC, só com ano, mês e dia: sem fuso.
import { deslocarMes, diaParaApi, mesParaApi } from './calendario'
import { dataDaApi, limitesDoMes, mesDaApi } from './data'

export type NomeDoPeriodo = 'ultimos7Dias' | 'esteMes' | 'mesPassado' | 'esteAno' | 'ultimos12Meses'

export interface Periodo {
  /** Como no campo: "dd/mm/aaaa" ou "mm/aaaa". */
  de: string
  ate: string
}

export interface PeriodoPronto extends Periodo {
  id: NomeDoPeriodo
}

function somarDias(dia: string, quantos: number): string {
  const [ano = 0, mes = 1, numero = 1] = dia.split('-').map(Number)
  const novo = new Date(Date.UTC(ano, mes - 1, numero + quantos))
  return diaParaApi({ ano: novo.getUTCFullYear(), mes: novo.getUTCMonth() + 1 }, novo.getUTCDate())
}

/** O mesmo dia um ano antes. Sem 29 de fevereiro naquele ano, o último dia do mês. */
function umAnoAntes(dia: string): string {
  const { ano, mes } = mesDaApi(dia.slice(0, 7))
  const mesmoMes = mesParaApi({ ano: ano - 1, mes })
  const ultimo = limitesDoMes(mesmoMes).ate.slice(0, 2)
  const numero = dia.slice(8)
  return `${mesmoMes}-${numero > ultimo ? ultimo : numero}`
}

const mesNoCampo = (mes: string) => `${mes.slice(5)}/${mes.slice(0, 4)}`

/**
 * Os períodos que cabem no tipo do campo, com o dia de hoje em "AAAA-MM-DD". "Este mês" e "Este ano" vão até
 * o fim deles, para o que já tem data marcada entrar. Por mês, só os que têm mais de um.
 */
export function periodosProntos(tipo: 'dia' | 'mes', hoje: string): PeriodoPronto[] {
  const mes = hoje.slice(0, 7)
  const ano = hoje.slice(0, 4)
  if (tipo === 'mes') {
    return [
      { id: 'esteAno', de: `01/${ano}`, ate: `12/${ano}` },
      {
        id: 'ultimos12Meses',
        de: mesNoCampo(mesParaApi(deslocarMes(mesDaApi(mes), -11))),
        ate: mesNoCampo(mes),
      },
    ]
  }
  const ate = dataDaApi(hoje)
  return [
    { id: 'ultimos7Dias', de: dataDaApi(somarDias(hoje, -6)), ate },
    { id: 'esteMes', ...limitesDoMes(mes) },
    { id: 'mesPassado', ...limitesDoMes(mesParaApi(deslocarMes(mesDaApi(mes), -1))) },
    { id: 'esteAno', de: `01/01/${ano}`, ate: `31/12/${ano}` },
    { id: 'ultimos12Meses', de: dataDaApi(somarDias(umAnoAntes(hoje), 1)), ate },
  ]
}
