import { limitesDoMes, mesDaApi } from './data'

describe('mês do painel, só sobre texto de data (RNF-16)', () => {
  it('lê o mês "AAAA-MM" da API', () => {
    expect(mesDaApi('2026-12')).toEqual({ ano: 2026, mes: 12 })
    expect(mesDaApi('2027-01')).toEqual({ ano: 2027, mes: 1 })
  })

  it.each([
    ['2026-12', '01/12/2026', '31/12/2026'],
    ['2027-01', '01/01/2027', '31/01/2027'],
    ['2026-04', '01/04/2026', '30/04/2026'],
    ['2026-02', '01/02/2026', '28/02/2026'],
    ['2028-02', '01/02/2028', '29/02/2028'],
  ])('os limites de %s são o primeiro e o último dia', (mes, de, ate) => {
    expect(limitesDoMes(mes)).toEqual({ de, ate })
  })
})
