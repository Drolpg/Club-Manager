import { describe, expect, it } from 'vitest'
import { MARCA_PADRAO_NEUTRA } from './api/marca'
import { letraSobre } from './contraste'

describe('a letra sobre uma cor', () => {
  it.each([
    ['#FFFF00', '#0F172A'],
    ['#ffffff', '#0F172A'],
    ['#000000', '#FFFFFF'],
    ['#1D4ED8', '#FFFFFF'],
  ])('sobre %s é %s', (fundo, letra) => {
    expect(letraSobre(fundo)).toBe(letra)
  })

  // Os pares calculados pela API: se a conta dela mudar, a daqui tem de acompanhar.
  it.each(['claro', 'escuro', 'neutro'] as const)('no tema %s, é a mesma que a API escolheu', (tema) => {
    const tokens = MARCA_PADRAO_NEUTRA.temas[tema]
    for (const papel of ['primaria', 'secundaria', 'acento']) {
      expect(letraSobre(tokens[`--marca-${papel}`])).toBe(tokens[`--texto-sobre-${papel}`])
    }
    expect(letraSobre(tokens['--erro'])).toBe(tokens['--texto-sobre-erro'])
  })
})
