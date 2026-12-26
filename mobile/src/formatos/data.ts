// Datas só como texto (RNF-16): sem cálculo de prazo, sem validação de calendário no app e sem converter
// datas da API com `new Date(...)` para evitar deslocamento de fuso horário.

const DATA_BR = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/
const DATA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/

function doisDigitos(valor: number | string): string {
  return String(valor).padStart(2, '0')
}

/**
 * Converte "dd/mm/aaaa" (com 1 ou 2 dígitos no dia e no mês) para "aaaa-mm-dd" sem validar calendário.
 * Vazio vira vazio; qualquer outro formato segue intacto para a API devolver o erro no campo.
 */
export function dataParaApi(digitado: string): string {
  const limpo = digitado.trim()
  if (!limpo) return ''
  const partes = DATA_BR.exec(limpo)
  if (!partes) return limpo
  const [, dia, mes, ano] = partes
  return `${ano}-${doisDigitos(mes ?? '')}-${doisDigitos(dia ?? '')}`
}

const MES_BR = /^(\d{1,2})\/(\d{4})$/

/** O mesmo para o mês: "mm/aaaa" vira "aaaa-mm"; o resto segue como digitado. */
export function mesDigitadoParaApi(digitado: string): string {
  const limpo = digitado.trim()
  const partes = MES_BR.exec(limpo)
  if (!partes) return limpo
  const [, mes, ano] = partes
  return `${ano}-${doisDigitos(mes ?? '')}`
}

/** Para filtros opcionais: vazio vira undefined; qualquer texto segue por `dataParaApi`. */
export function dataOpcionalParaApi(digitado: string): string | undefined {
  const convertido = dataParaApi(digitado)
  return convertido ? convertido : undefined
}

/** Para o filtro de uma lista: só a data inteira filtra. Pela metade, ainda não é um pedido à API. */
export function dataDoFiltroParaApi(digitado: string): string | undefined {
  return DATA_BR.test(digitado.trim()) ? dataParaApi(digitado) : undefined
}

/** Sugestão inicial de data de hoje do aparelho em "dd/mm/aaaa". Aceita `Date` injetável para testes. */
export function dataDeHoje(agora: Date = new Date()): string {
  return `${doisDigitos(agora.getDate())}/${doisDigitos(agora.getMonth() + 1)}/${agora.getFullYear()}`
}

/** Troca pura "AAAA-MM-DD" para "DD/MM/AAAA", sem passar por `Date`. */
export function dataDaApi(iso: string): string {
  const partes = DATA_ISO.exec(iso.trim())
  if (!partes) return iso
  const [, ano, mes, dia] = partes
  return `${dia}/${mes}/${ano}`
}

/** Só o dia e o mês de "AAAA-MM-DD", em "DD/MM", para as linhas curtas; a data inteira vai no rótulo lido. */
export function diaEMesDaApi(iso: string): string {
  const partes = DATA_ISO.exec(iso.trim())
  return partes ? `${partes[3]}/${partes[2]}` : iso
}

/** O mês "AAAA-MM" da API em ano e mês. */
export function mesDaApi(mes: string): { ano: number; mes: number } {
  const [ano, numero] = mes.split('-')
  return { ano: Number(ano), mes: Number(numero) }
}

/** O primeiro e o último dia do mês "AAAA-MM" em "dd/mm/aaaa". Conta de data, só em UTC. */
export function limitesDoMes(mes: string): { de: string; ate: string } {
  const { ano, mes: numero } = mesDaApi(mes)
  // O dia zero do mês seguinte é o último dia deste.
  const ultimo = new Date(Date.UTC(ano, numero, 0)).getUTCDate()
  const sufixo = `${doisDigitos(numero)}/${ano}`
  return { de: `01/${sufixo}`, ate: `${doisDigitos(ultimo)}/${sufixo}` }
}

const UM_DIA = 24 * 60 * 60 * 1000

/**
 * Quantos dias do calendário do aparelho passaram desde um instante da API. É só leitura ("há 4 dias"): não
 * diz se algo passou do prazo, o que só a API sabe.
 */
export function diasDesde(instante: string, agora: Date = new Date()): number {
  const dia = (data: Date) => Date.UTC(data.getFullYear(), data.getMonth(), data.getDate())
  return Math.max(0, (dia(agora) - dia(new Date(instante))) / UM_DIA)
}

const INICIO = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/
const HORA = /^(\d{1,2}):(\d{2})$/

/** O dia de um início da API ("AAAA-MM-DDThh:mm:ss±hh:mm") em "dd/mm/aaaa", recortado do texto, sem fuso. */
export function dataDoInicio(inicio: string): string {
  const partes = INICIO.exec(inicio.trim())
  if (!partes) return inicio
  const [, ano, mes, dia] = partes
  return `${dia}/${mes}/${ano}`
}

/** A hora de um início da API em "hh:mm", recortada do texto, sem fuso. */
export function horaDoInicio(inicio: string): string {
  const partes = INICIO.exec(inicio.trim())
  if (!partes) return ''
  return `${partes[4]}:${partes[5]}`
}

/**
 * Junta "dd/mm/aaaa" e "hh:mm" em "AAAA-MM-DDThh:mm", sem fuso: a API lê a data e a hora no fuso do clube.
 * Fora do formato, devolve o digitado para a API responder o erro no campo.
 */
export function inicioParaApi(data: string, hora: string): string {
  const dia = DATA_BR.exec(data.trim())
  const horario = HORA.exec(hora.trim())
  if (!dia || !horario) return `${data.trim()} ${hora.trim()}`.trim()
  const [, d, m, a] = dia
  return `${a}-${doisDigitos(m ?? '')}-${doisDigitos(d ?? '')}T${doisDigitos(horario[1] ?? '')}:${horario[2]}`
}
