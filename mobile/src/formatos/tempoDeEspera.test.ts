import { TEXTOS } from '@/textos'

import { diasDesde } from './data'

// Os instantes são montados na hora local do aparelho, como a pessoa os vê.
const local = (dia: number, hora: number) => new Date(2026, 11, dia, hora).toISOString()

describe('há quanto tempo espera', () => {
  const agora = new Date(2026, 11, 10, 9)

  it.each([
    [local(10, 8), 0],
    [local(9, 23), 1],
    [local(6, 12), 4],
    // O relógio do aparelho pode estar atrasado: nunca é negativo.
    [local(11, 8), 0],
  ])('de %s até o dia 10 são %s dias do calendário', (iso, dias) => {
    expect(diasDesde(iso, agora)).toBe(dias)
  })

  it('diz "hoje", "há 1 dia" e "há 4 dias"', () => {
    expect([0, 1, 4].map(TEXTOS.haDias)).toEqual(['hoje', 'há 1 dia', 'há 4 dias'])
  })
})
