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

/** Para filtros opcionais: vazio vira undefined; qualquer texto segue por `dataParaApi`. */
export function dataOpcionalParaApi(digitado: string): string | undefined {
  const convertido = dataParaApi(digitado)
  return convertido ? convertido : undefined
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
