export const dataEHora = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

/** Formata data ISO simples ("2026-12-10") em "10/12/2026" sem deslocamento de fuso. */
export function dataCurta(valor: string | null): string {
  if (!valor) return '—'
  const partes = valor.split('-')
  return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : valor
}

/** O dia de hoje em "2026-11-27", na hora de quem lê. */
export function hoje(): string {
  const agora = new Date()
  const doisDigitos = (numero: number) => String(numero).padStart(2, '0')
  return [agora.getFullYear(), doisDigitos(agora.getMonth() + 1), doisDigitos(agora.getDate())].join('-')
}

/** O instante de agora em "2026-11-27T19:30", na hora de quem lê. */
export function agora(): string {
  const [horas, minutos] = [new Date().getHours(), new Date().getMinutes()]
  return `${hoje()}T${String(horas).padStart(2, '0')}:${String(minutos).padStart(2, '0')}`
}

// Dia ou mês com o ano completo: ao digitar "2026", o campo passa por "0002", "0020" e "0202".
const COMPLETO = /^[1-9]\d{3}-\d{2}(-\d{2})?$/

/** O aviso de que o período está invertido, ou nada. Só compara o que já está completo. */
export function avisoDoPeriodo(
  de = '',
  ate = '',
  frase = 'O fim do período vem antes do início.',
): string | undefined {
  return COMPLETO.test(de) && COMPLETO.test(ate) && de > ate ? frase : undefined
}

const soODia = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' })

/** O dia de um instante da API em "27/11/2026", na hora de quem lê. */
export function diaDoInstante(instante: string): string {
  return soODia.format(new Date(instante))
}

const diaEMes = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' })
const soAHora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })
const diaDaSemana = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'UTC' })
const nomeDoMes = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' })

function comMaiuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

/** De "Janeiro" a "Dezembro". */
export const MESES = Array.from({ length: 12 }, (_, mes) =>
  comMaiuscula(nomeDoMes.format(new Date(Date.UTC(2026, mes, 1)))),
)

/** De "segunda-feira" a "domingo": a posição mais um é o número do dia na API. 05/01/2026 é segunda. */
export const DIAS_DA_SEMANA = Array.from({ length: 7 }, (_, dia) =>
  diaDaSemana.format(new Date(Date.UTC(2026, 0, 5 + dia))),
)

/** Um instante da API em "05/12, 19:00", na hora de quem lê. */
export function diaEHora(instante: string): string {
  const data = new Date(instante)
  return `${diaEMes.format(data)}, ${soAHora.format(data)}`
}

/** "2026-12-10" em "10/12". */
export function diaCurto(valor: string): string {
  return dataCurta(valor).slice(0, 5)
}

/** "2026-11-28" em "Sábado, 28 de novembro", sem deslocamento de fuso. */
export function dataPorExtenso(valor: string): string {
  const data = new Date(`${valor}T00:00:00Z`)
  return comMaiuscula(`${diaDaSemana.format(data)}, ${data.getUTCDate()} de ${nomeDoMes.format(data)}`)
}

/** "2026-11" em "Novembro de 2026", para um título. */
export function mesPorExtenso(mes: string): string {
  return comMaiuscula(`${nomeDoMes.format(new Date(`${mes}-01T00:00:00Z`))} de ${mes.slice(0, 4)}`)
}

/** A parte que a API manda em milésimos, em porcentagem: 977 vira "97,7%" e 800, "80%". Não arredonda. */
export function porcentagem(milesimos: number): string {
  const decimo = milesimos % 10
  return `${Math.trunc(milesimos / 10)}${decimo ? `,${decimo}` : ''}%`
}

/**
 * Valor em dinheiro, que a API manda como texto com duas casas ("1234.50"), em reais ("R$ 1.234,50").
 * O negativo leva o sinal na frente. Só mexe no texto: o valor nunca passa por ponto flutuante.
 */
export function reais(valor: string | null): string {
  if (valor === null) return '—'
  if (valor.startsWith('-')) return `-${reais(valor.slice(1))}`
  const [inteiro, centavos = '00'] = valor.split('.')
  const comMilhar = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `R$ ${comMilhar},${centavos.padEnd(2, '0')}`
}

// Milhar em grupos exatos de três, sem zero à frente, com ou sem a vírgula decimal: "1.500", "1.234.567,89".
const COM_MILHAR = /^-?[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/
// Sem ponto e com uma vírgula só: "1500,00", "0,5".
const SO_A_VIRGULA = /^[^.,]*,[^.,]*$/

/**
 * O valor digitado com a escrita brasileira na forma da API: o ponto de milhar sai e a vírgula decimal vira
 * ponto. O resto segue como foi digitado: o ponto decimal ("150.00"), que a API entende, e o ambíguo ou
 * malformado, que ela recusa no campo. É a mesma regra do aplicativo (`mobile/src/formatos/dinheiro.ts`).
 */
export function valorParaApi(digitado: string): string {
  const limpo = digitado.replace(/\s/g, '')
  if (COM_MILHAR.test(limpo)) return limpo.replace(/\./g, '').replace(',', '.')
  if (SO_A_VIRGULA.test(limpo)) return limpo.replace(',', '.')
  return limpo
}

/** O valor que a API manda ("300.00") como se escreve num campo ("300,00"). */
export function comVirgula(valor: string): string {
  return valor.replace('.', ',')
}

/** Quanto sobra de `de` tirando os `menos`, em centavos inteiros. `null` se não sobra nada. */
export function sobra(de: string, menos: string[]): string | null {
  const emCentavos = (valor: string) => Number(valor.replace('.', ''))
  const resto = menos.reduce((total, valor) => total - emCentavos(valor), emCentavos(de))
  if (!(resto > 0)) return null
  return `${Math.floor(resto / 100)}.${String(resto % 100).padStart(2, '0')}`
}

/** O valor da API multiplicado, em centavos inteiros. `null` se não é um número com até duas casas. */
export function vezes(valor: string, quantidade: number): string | null {
  const partes = /^(\d+)(?:\.(\d{1,2}))?$/.exec(valor)
  if (!partes) return null
  const centavos = BigInt(partes[1] + (partes[2] ?? '').padEnd(2, '0')) * BigInt(quantidade)
  return `${centavos / 100n}.${String(centavos % 100n).padStart(2, '0')}`
}

/** Soma exata em centavos inteiros de strings decimais ("10.50" ou "10,50"), sem ponto flutuante. */
export function somarCentavos(valores: string[]): string {
  let total = 0
  for (const bruto of valores) {
    const limpo = bruto.trim().replace(',', '.')
    if (!/^\d+(\.\d{1,2})?$/.test(limpo)) continue
    const [reaisParte, centParte = ''] = limpo.split('.')
    total += Number(reaisParte) * 100 + Number(centParte.padEnd(2, '0'))
  }
  const reaisParte = Math.floor(total / 100)
  const centParte = String(total % 100).padStart(2, '0')
  return `${reaisParte}.${centParte}`
}

/** O tamanho de um arquivo, de bytes para "35 MB". */
export function megabytes(bytes: number): string {
  return `${Math.max(1, Math.round(bytes / 1_000_000))} MB`
}
