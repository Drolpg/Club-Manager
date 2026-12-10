// A API devolve os históricos do mais antigo para o mais recente; o app mostra do mais recente para o mais
// antigo em cobranças, entradas, recorrências e suspensões, sem mudar o que a API guarda.
import type { RegistroDoHistorico } from './consultas'

export function ordenarHistoricoMaisRecente(registros: RegistroDoHistorico[]): RegistroDoHistorico[] {
  return registros
    .map((registro, indice) => ({ registro, indice }))
    .sort((a, b) => {
      const tempoA = Date.parse(a.registro.criado_em)
      const tempoB = Date.parse(b.registro.criado_em)
      if (!Number.isNaN(tempoA) && !Number.isNaN(tempoB) && tempoA !== tempoB) {
        return tempoB - tempoA
      }
      if (a.registro.criado_em !== b.registro.criado_em) {
        return b.registro.criado_em.localeCompare(a.registro.criado_em)
      }
      return b.indice - a.indice
    })
    .map((item) => item.registro)
}
