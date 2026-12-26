import { periodosProntos } from './periodos'

const dias = (hoje: string) =>
  Object.fromEntries(periodosProntos('dia', hoje).map(({ id, de, ate }) => [id, `${de} a ${ate}`]))
const meses = (hoje: string) =>
  Object.fromEntries(periodosProntos('mes', hoje).map(({ id, de, ate }) => [id, `${de} a ${ate}`]))

describe('períodos prontos em dias', () => {
  it('num dia comum', () => {
    expect(dias('2026-12-26')).toEqual({
      ultimos7Dias: '20/12/2026 a 26/12/2026',
      esteMes: '01/12/2026 a 31/12/2026',
      mesPassado: '01/11/2026 a 30/11/2026',
      esteAno: '01/01/2026 a 31/12/2026',
      ultimos12Meses: '27/12/2025 a 26/12/2026',
    })
  })

  it('em 1º de janeiro, a semana e o mês passado ficam no ano anterior', () => {
    expect(dias('2027-01-01')).toEqual({
      ultimos7Dias: '26/12/2026 a 01/01/2027',
      esteMes: '01/01/2027 a 31/01/2027',
      mesPassado: '01/12/2026 a 31/12/2026',
      esteAno: '01/01/2027 a 31/12/2027',
      ultimos12Meses: '02/01/2026 a 01/01/2027',
    })
  })

  it.each([
    ['2027-03-31', '01/02/2027 a 28/02/2027'],
    ['2028-03-31', '01/02/2028 a 29/02/2028'],
  ])('em 31 de março (%s), o mês passado é fevereiro inteiro', (hoje, fevereiro) => {
    expect(dias(hoje).mesPassado).toBe(fevereiro)
  })

  it.each([
    ['2028-02-29', '01/03/2027 a 29/02/2028'],
    ['2029-02-28', '29/02/2028 a 28/02/2029'],
    ['2028-03-01', '02/03/2027 a 01/03/2028'],
  ])('com ano bissexto (%s), os 12 meses não repetem nem pulam dia', (hoje, periodo) => {
    expect(dias(hoje).ultimos12Meses).toBe(periodo)
  })

  it('a semana atravessa 29 de fevereiro', () => {
    expect(dias('2028-03-01').ultimos7Dias).toBe('24/02/2028 a 01/03/2028')
  })
})

describe('períodos prontos em meses', () => {
  it('só o ano e os 12 meses, contando o de hoje', () => {
    expect(meses('2027-01-01')).toEqual({
      esteAno: '01/2027 a 12/2027',
      ultimos12Meses: '02/2026 a 01/2027',
    })
    expect(meses('2028-02-29')).toEqual({
      esteAno: '01/2028 a 12/2028',
      ultimos12Meses: '03/2027 a 02/2028',
    })
  })
})
