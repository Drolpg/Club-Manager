import { valorParaEdicao } from './dinheiro'

// O valor da API vira texto editável com vírgula, sem passar por número (convenção de dinheiro, RNF-16).
describe('valorParaEdicao', () => {
  it.each([
    ['1500.00', '1500,00'],
    ['150', '150,00'],
    ['150.5', '150,50'],
    ['0.05', '0,05'],
    [' 99.90 ', '99,90'],
    ['12.345', '12,345'],
    ['abc', 'abc'],
    ['', ''],
  ])('%p vira %p', (daApi, esperado) => {
    expect(valorParaEdicao(daApi)).toBe(esperado)
  })
})
