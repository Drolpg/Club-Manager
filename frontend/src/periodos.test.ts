import { describe, expect, it } from 'vitest'
import { PERIODOS_EM_DIAS, PERIODOS_EM_MESES, mesesProntos, periodoPronto } from './periodos'

describe('períodos prontos, em dias', () => {
  it.each([
    // Um dia comum.
    ['2026-11-20', 'ULTIMOS_7_DIAS', '2026-11-14', '2026-11-20'],
    ['2026-11-20', 'ESTE_MES', '2026-11-01', '2026-11-30'],
    ['2026-11-20', 'MES_PASSADO', '2026-10-01', '2026-10-31'],
    ['2026-11-20', 'ESTE_ANO', '2026-01-01', '2026-12-31'],
    ['2026-11-20', 'ULTIMOS_12_MESES', '2025-11-21', '2026-11-20'],
    // 1º de janeiro: o mês e a semana passados são de outro ano.
    ['2027-01-01', 'ULTIMOS_7_DIAS', '2026-12-26', '2027-01-01'],
    ['2027-01-01', 'ESTE_MES', '2027-01-01', '2027-01-31'],
    ['2027-01-01', 'MES_PASSADO', '2026-12-01', '2026-12-31'],
    ['2027-01-01', 'ESTE_ANO', '2027-01-01', '2027-12-31'],
    ['2027-01-01', 'ULTIMOS_12_MESES', '2026-01-02', '2027-01-01'],
    // 31 de março: fevereiro não tem dia 31.
    ['2026-03-31', 'ESTE_MES', '2026-03-01', '2026-03-31'],
    ['2026-03-31', 'MES_PASSADO', '2026-02-01', '2026-02-28'],
    ['2026-03-31', 'ULTIMOS_12_MESES', '2025-04-01', '2026-03-31'],
    // Ano bissexto.
    ['2028-02-10', 'ESTE_MES', '2028-02-01', '2028-02-29'],
    ['2028-03-31', 'MES_PASSADO', '2028-02-01', '2028-02-29'],
    ['2028-03-01', 'ULTIMOS_7_DIAS', '2028-02-24', '2028-03-01'],
    ['2028-02-29', 'ULTIMOS_12_MESES', '2027-03-01', '2028-02-29'],
    ['2029-02-28', 'ULTIMOS_12_MESES', '2028-02-29', '2029-02-28'],
  ] as const)('em %s, %s vai de %s a %s', (dia, periodo, de, ate) => {
    expect(periodoPronto(periodo, dia)).toEqual({ de, ate })
  })
})

describe('períodos prontos, em meses', () => {
  it.each([
    ['2026-11-20', 'ESTE_ANO', '2026-01', '2026-12'],
    ['2026-11-20', 'ULTIMOS_12_MESES', '2025-12', '2026-11'],
    ['2027-01-01', 'ESTE_ANO', '2027-01', '2027-12'],
    ['2027-01-01', 'ULTIMOS_12_MESES', '2026-02', '2027-01'],
    ['2026-12-31', 'ULTIMOS_12_MESES', '2026-01', '2026-12'],
    ['2026-03-31', 'ULTIMOS_12_MESES', '2025-04', '2026-03'],
    ['2028-02-29', 'ULTIMOS_12_MESES', '2027-03', '2028-02'],
  ] as const)('em %s, %s vai de %s a %s', (dia, periodo, de, ate) => {
    expect(mesesProntos(periodo, dia)).toEqual({ de, ate })
  })
})

it('por mês, só oferece os que têm mais de um', () => {
  expect(PERIODOS_EM_DIAS.map((periodo) => periodo.rotulo)).toEqual([
    'Últimos 7 dias',
    'Este mês',
    'Mês passado',
    'Este ano',
    'Últimos 12 meses',
  ])
  expect(PERIODOS_EM_MESES.map((periodo) => periodo.rotulo)).toEqual(['Este ano', 'Últimos 12 meses'])
})
