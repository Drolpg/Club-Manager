// Dinheiro só como texto (convenção de dinheiro da spec): a API manda e recebe "1500.00", e o app nunca
// converte para número. As duas únicas contas são `vezes` e `somar`, em centavos inteiros (RNF-16).

const NUMERO_DA_API = /^(-?)(\d+)(?:\.(\d+))?$/

function agruparMilhares(inteiro: string): string {
  return inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

/** "1500.00" → "R$ 1.500,00", com espaço não separável, como o Intl do site. Sem valor, um traço. */
export function reais(texto: string | null): string {
  if (texto === null) return '—'
  const partes = NUMERO_DA_API.exec(texto)
  if (!partes) return texto
  const [, sinal, inteiro, decimais = ''] = partes
  const centavos = `${decimais}00`.slice(0, 2)
  return `${sinal}R$ ${agruparMilhares(inteiro ?? '0')},${centavos}`
}

// Milhar em grupos exatos de três, sem zero à frente, com ou sem a vírgula decimal: "1.500", "1.234.567,89".
const COM_MILHAR = /^-?[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/
// Sem ponto e com uma vírgula só: "1500,00", "0,5".
const SO_A_VIRGULA = /^[^.,]*,[^.,]*$/

/**
 * O valor digitado com a escrita brasileira na forma da API: o ponto de milhar sai e a vírgula decimal vira
 * ponto. O resto segue como ficou: o ponto decimal ("150.00"), que a API já entende, e o ambíguo ou
 * malformado, que ela recusa no campo. O app não adivinha valor. Vazio é nulo.
 */
export function valorParaApi(digitado: string): string | null {
  const limpo = digitado.replace(/\s/g, '')
  if (!limpo) return null
  if (COM_MILHAR.test(limpo)) return limpo.replace(/\./g, '').replace(',', '.')
  if (SO_A_VIRGULA.test(limpo)) return limpo.replace(',', '.')
  return limpo
}

/**
 * O valor da API como texto editável na escrita brasileira, sem passar por número: "1500.00" → "1500,00",
 * "150" → "150,00", "150.5" → "150,50". O que não for número da API segue como veio.
 */
export function valorParaEdicao(textoDaApi: string): string {
  const limpo = textoDaApi.trim()
  const partes = NUMERO_DA_API.exec(limpo)
  if (!partes) return limpo
  const [, sinal, inteiro, decimais = ''] = partes
  return `${sinal}${inteiro},${decimais.padEnd(2, '0')}`
}

function centavos(valor: string): bigint | null {
  const partes = /^(\d+)(?:\.(\d{1,2}))?$/.exec(valor)
  if (!partes) return null
  const [, inteiro = '', decimais = ''] = partes
  return BigInt(inteiro + decimais.padEnd(2, '0'))
}

function deCentavos(total: bigint): string {
  const texto = String(total).padStart(3, '0')
  return `${texto.slice(0, -2)}.${texto.slice(-2)}`
}

/**
 * O valor da API tantas vezes, em centavos inteiros: "120.00" duas vezes é "240.00". É só para a pessoa
 * conferir um envio em lote; quem grava os valores é a API. Nulo se o valor não estiver na forma da API.
 */
export function vezes(valor: string, quantas: number): string | null {
  const um = centavos(valor)
  return um === null ? null : deCentavos(um * BigInt(quantas))
}

/** A soma de dois totais da API, em centavos inteiros. Nulo se um deles não estiver na forma da API. */
export function somar(um: string, outro: string): string | null {
  const [a, b] = [centavos(um), centavos(outro)]
  return a === null || b === null ? null : deCentavos(a + b)
}
