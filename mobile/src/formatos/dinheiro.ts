// Dinheiro só como texto (convenção de dinheiro da spec): a API manda e recebe "1500.00", e o app nunca
// converte para número nem faz conta com valor (RNF-16).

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

/**
 * O valor digitado com a escrita brasileira na forma da API: os pontos são separadores de milhar e saem, e a
 * vírgula decimal vira ponto. Vazio é nulo. O que não for número segue como ficou, e a API devolve o erro do
 * campo.
 */
export function valorParaApi(digitado: string): string | null {
  const limpo = digitado.replace(/\s/g, '')
  if (!limpo) return null
  return limpo.replace(/\./g, '').replace(',', '.')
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
