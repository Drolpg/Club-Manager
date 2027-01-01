// O calendário de um mês, só com ano, mês e dia: as contas são em UTC e não dependem do fuso do aparelho.

export interface Mes {
  ano: number
  // De 1 a 12.
  mes: number
}

/** Os dias que o calendário deixa escolher, contando o de hoje. Sem limite, todos. */
export type LimiteDaData = 'ate-hoje' | 'desde-hoje'

const doisDigitos = (valor: number) => String(valor).padStart(2, '0')

export function deslocarMes({ ano, mes }: Mes, quanto: number): Mes {
  const indice = ano * 12 + (mes - 1) + quanto
  return { ano: Math.floor(indice / 12), mes: (indice % 12) + 1 }
}

export function mesParaApi({ ano, mes }: Mes): string {
  return `${ano}-${doisDigitos(mes)}`
}

export function diaParaApi(mes: Mes, dia: number): string {
  return `${mesParaApi(mes)}-${doisDigitos(dia)}`
}

/** "AAAA-MM-DD" do dia do aparelho. */
export function diaDeHoje(agora: Date = new Date()): string {
  return diaParaApi({ ano: agora.getFullYear(), mes: agora.getMonth() + 1 }, agora.getDate())
}

/** O dia da semana de "AAAA-MM-DD", de 0 (domingo) a 6. */
export function diaDaSemanaDe(dia: string): number {
  const [ano = 0, mes = 1, numero = 1] = dia.split('-').map(Number)
  return new Date(Date.UTC(ano, mes - 1, numero)).getUTCDay()
}

/** As semanas do mês, de domingo a sábado; nulo é a casa vazia. */
export function semanasDoMes(mes: Mes): (number | null)[][] {
  const vazias = diaDaSemanaDe(diaParaApi(mes, 1))
  // O dia zero do mês seguinte é o último dia deste.
  const ultimo = new Date(Date.UTC(mes.ano, mes.mes, 0)).getUTCDate()
  return Array.from({ length: Math.ceil((vazias + ultimo) / 7) }, (_, semana) =>
    Array.from({ length: 7 }, (_, coluna) => {
      const dia = semana * 7 + coluna - vazias + 1
      return dia >= 1 && dia <= ultimo ? dia : null
    }),
  )
}

/** Vale para um dia ("AAAA-MM-DD") e para um mês ("AAAA-MM"): o mês de hoje está sempre dentro. */
export function foraDoLimite(valor: string, hoje: string, limite: LimiteDaData | undefined): boolean {
  const referencia = hoje.slice(0, valor.length)
  if (limite === 'ate-hoje') return valor > referencia
  return limite === 'desde-hoje' && valor < referencia
}

/** O nome do mês como título: os do catálogo são minúsculos, para o meio de uma frase. */
export function comMaiuscula(texto: string): string {
  return `${texto.charAt(0).toUpperCase()}${texto.slice(1)}`
}
