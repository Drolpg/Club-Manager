// Cada valor do relatório chega sem formatação; o tipo da coluna diz como mostrar.
import { dataDaApi } from '@/formatos/data'
import { reais } from '@/formatos/dinheiro'
import { TEXTOS } from '@/textos'

import type { Linha, TabelaNaTela } from './naTela'

/** Inteiro com o ponto de milhar, sem conta e sem o idioma do aparelho. */
export const inteiro = (valor: number | string) => String(valor).replace(/\B(?=(\d{3})+(?!\d))/g, '.')

/** O valor como a pessoa lê; vazio, null. O tipo que este app ainda não conhece sai como veio. */
export function comoTexto(tipo: string, valor: Linha[number] | undefined): string | null {
  if (valor === null || valor === undefined || valor === '') return null
  if (tipo === 'DINHEIRO') return reais(String(valor))
  if (tipo === 'DATA') return dataDaApi(String(valor))
  if (tipo === 'INTEIRO') return inteiro(String(valor))
  if (tipo === 'SIM_NAO') return valor ? TEXTOS.relatorios.sim : TEXTOS.relatorios.nao
  return String(valor)
}

/** Uma linha da tabela como cartão: a primeira coluna de texto dá o título; as vazias ficam de fora. */
export function linhaComoCartao(colunas: TabelaNaTela['colunas'], linha: Linha) {
  const doTitulo = colunas.findIndex(({ tipo }, coluna) => tipo === 'TEXTO' && linha[coluna])
  const campos = colunas.flatMap(({ nome, tipo }, coluna) => {
    const valor = coluna === doTitulo ? null : comoTexto(tipo, linha[coluna])
    return valor === null ? [] : [{ rotulo: nome, valor }]
  })
  return { titulo: doTitulo < 0 ? null : String(linha[doTitulo]), campos }
}
