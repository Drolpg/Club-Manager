import { reais } from './dinheiro'

// Os valores do painel chegam como texto decimal e saem formatados, sem passar por número (RNF-16).
describe('valores do painel em reais', () => {
  it.each([
    ['1234567.89', 'R$ 1.234.567,89'],
    ['-10.50', '-R$ 10,50'],
    ['0.00', 'R$ 0,00'],
    ['1000000', 'R$ 1.000.000,00'],
    ['0.1', 'R$ 0,10'],
  ])('%s sai como %s', (texto, esperado) => {
    // O espaço depois do "R$" é não separável, como no site.
    expect(reais(texto)).toBe(esperado.replace(' ', '\u00a0'))
  })
})
