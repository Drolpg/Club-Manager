// A máscara dos campos de data, de mês e de hora: a pessoa digita só algarismos e os separadores aparecem
// sozinhos. É conta de texto, sem fuso. O que não dá para entender é recusado, e nunca vira outra data.
import { dataDaApi, dataDeHoje, dataParaApi, mesDigitadoParaApi } from './data'

export type TipoDeMascara = 'dia' | 'mes' | 'hora'

const PARTES: Record<TipoDeMascara, readonly number[]> = { dia: [2, 2, 4], mes: [2, 4], hora: [2, 2] }

// Os anos que a API aceita numa data.
export const ANO_MINIMO = 2000
export const ANO_MAXIMO = 2100
// Um ano colado com dois algarismos é deste século, desde que não caia longe demais de hoje.
const ANOS_A_FRENTE = 10

const algarismos = (texto: string) => texto.replace(/\D/g, '')
const total = (tipo: TipoDeMascara) => PARTES[tipo].reduce((soma, parte) => soma + parte, 0)

function comSeparadores(tipo: TipoDeMascara, numeros: string): string {
  const pedacos: string[] = []
  let resto = numeros
  for (const tamanho of PARTES[tipo]) {
    if (!resto) break
    pedacos.push(resto.slice(0, tamanho))
    resto = resto.slice(tamanho)
  }
  return pedacos.join(tipo === 'hora' ? ':' : '/')
}

export type SituacaoDoTexto = 'vazio' | 'incompleto' | 'invalido' | 'certo'

/** Se o texto, já com a máscara, é uma data, um mês ou uma hora que existe. */
export function situacaoDoTexto(tipo: TipoDeMascara, texto: string): SituacaoDoTexto {
  if (texto === '') return 'vazio'
  const numeros = algarismos(texto)
  if (numeros.length < total(tipo)) return 'incompleto'
  const [primeira = 0, segunda = 0, terceira = 0] = texto.split(/[/:]/).map(Number)
  if (tipo === 'hora') return primeira <= 23 && segunda <= 59 ? 'certo' : 'invalido'
  const [dia, mes, ano] = tipo === 'mes' ? [1, primeira, segunda] : [primeira, segunda, terceira]
  if (ano < ANO_MINIMO || ano > ANO_MAXIMO || mes < 1 || mes > 12) return 'invalido'
  // O dia zero do mês seguinte é o último dia deste.
  const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate()
  return dia >= 1 && dia <= ultimo ? 'certo' : 'invalido'
}

/** O texto do campo na forma da API, só quando é uma data ou um mês que existe. */
export function valorCerto(tipo: 'dia' | 'mes', texto: string): string | null {
  if (situacaoDoTexto(tipo, texto) !== 'certo') return null
  return tipo === 'dia' ? dataParaApi(texto) : mesDigitadoParaApi(texto)
}

/** Se o fim vem antes do começo. Só compara duas datas, ou dois meses, que existem. */
export function periodoInvertido(tipo: 'dia' | 'mes', de: string, ate: string): boolean {
  const [comeco, fim] = [valorCerto(tipo, de), valorCerto(tipo, ate)]
  return comeco !== null && fim !== null && fim < comeco
}

const dois = (texto = '') => texto.padStart(2, '0')

function anoInteiro(ano: string, anoAtual: number): string | null {
  if (ano.length === 4) return ano
  const inteiro = 2000 + Number(ano)
  return inteiro <= anoAtual + ANOS_A_FRENTE ? String(inteiro) : null
}

// Só algarismos: "ddmmaaaa" e "aaaammdd" nunca se confundem, porque o ano aceito começa com 20 ou 21 e
// nenhum mês é 20 nem 21.
function semSeparador(tipo: TipoDeMascara, numeros: string): string {
  const direto = comSeparadores(tipo, numeros)
  if (tipo === 'hora' || situacaoDoTexto(tipo, direto) === 'certo') return direto
  const doAno = numeros.slice(6) + numeros.slice(4, 6) + numeros.slice(0, 4)
  const contrario = comSeparadores(tipo, doAno)
  return situacaoDoTexto(tipo, contrario) === 'certo' ? contrario : direto
}

/** Uma data, um mês ou uma hora inteira, nas formas em que costuma vir ao colar. */
function interpretar(tipo: TipoDeMascara, bruto: string, anoAtual: number): string | null {
  const texto = bruto.trim()
  if (/^\d+$/.test(texto)) return texto.length === total(tipo) ? semSeparador(tipo, texto) : null
  if (tipo === 'hora') {
    const hora = /^(\d{1,2})(?:[:h](\d{2})|h)$/i.exec(texto)
    return hora ? `${dois(hora[1])}:${hora[2] ?? '00'}` : null
  }
  if (tipo === 'dia') {
    const daApi = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:T.*)?$/.exec(texto)
    if (daApi) return dataDaApi(`${daApi[1]}-${dois(daApi[2])}-${dois(daApi[3])}`)
    const daqui = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})$/.exec(texto)
    const ano = daqui && anoInteiro(daqui[3] ?? '', anoAtual)
    return daqui && ano ? `${dois(daqui[1])}/${dois(daqui[2])}/${ano}` : null
  }
  const daApi = /^(\d{4})[-/.](\d{1,2})$/.exec(texto)
  if (daApi) return `${dois(daApi[2])}/${daApi[1]}`
  const daqui = /^(\d{1,2})[-/.](\d{4}|\d{2})$/.exec(texto)
  const ano = daqui && anoInteiro(daqui[2] ?? '', anoAtual)
  return daqui && ano ? `${dois(daqui[1])}/${ano}` : null
}

function iguaisNoComeco(uma: string, outra: string): number {
  let quantos = 0
  while (quantos < uma.length && quantos < outra.length && uma[quantos] === outra[quantos]) quantos++
  return quantos
}

const aoContrario = (texto: string) => [...texto].reverse().join('')

interface ComMascara {
  texto: string
  /** Onde o cursor fica no texto novo. */
  cursor: number
  /** O que chegou não foi entendido: o texto é o de antes. */
  recusado?: true
}

/**
 * O texto do campo depois de uma mudança. `cursor` é o que o sistema informou junto dela; sem ele, o ponto da
 * mudança sai da comparação dos dois textos.
 */
export function aplicarMascara(
  tipo: TipoDeMascara,
  antes: string,
  novo: string,
  cursor?: number,
  anoAtual: number = Number(dataDeHoje().slice(-4)),
): ComMascara {
  if (novo.trim() === '') return { texto: '', cursor: 0 }
  const recusa: ComMascara = { texto: antes, cursor: antes.length, recusado: true }
  const ponto = cursor ?? novo.length - iguaisNoComeco(aoContrario(antes), aoContrario(novo))
  const ateAqui = novo.slice(0, ponto)
  const depois = novo.slice(ponto)
  const mantido = Math.min(iguaisNoComeco(antes, ateAqui), Math.max(0, antes.length - depois.length))
  const inserido = ateAqui.slice(mantido)

  if (inserido.length > 1) {
    // Pode ter sido por cima de tudo ou depois do que havia. Se couberem duas datas diferentes, não adivinha.
    const [inteiro, trecho] = [interpretar(tipo, novo, anoAtual), interpretar(tipo, inserido, anoAtual)]
    if (inteiro && trecho && inteiro !== trecho) return recusa
    const entendido = inteiro ?? trecho
    if (entendido) return { texto: entendido, cursor: entendido.length }
    if (/\D/.test(inserido) || algarismos(novo).length > total(tipo)) return recusa
  }

  let numeros = algarismos(ateAqui)
  let resto = algarismos(depois)
  // A barra de um teclado físico: "5/" é "05/".
  const naPrimeiraMetade = numeros.length % 2 === 1 && numeros.length <= total(tipo) - PARTES[tipo].at(-1)!
  if (/^\D$/.test(inserido) && resto === '' && naPrimeiraMetade && !numeros.endsWith('0')) {
    numeros = `${numeros.slice(0, -1)}0${numeros.slice(-1)}`
  }
  // Com o campo cheio, o que se digita no meio toma o lugar do que vinha depois, sem empurrar o ano.
  const sobra = numeros.length + resto.length - total(tipo)
  if (sobra > 0) resto = resto.slice(sobra)
  numeros = numeros.slice(0, total(tipo))
  return { texto: comSeparadores(tipo, numeros + resto), cursor: comSeparadores(tipo, numeros).length }
}
