import { reais, somar, valorParaApi, vezes } from './dinheiro'

// Espaço não separável entre "R$" e o número, como o Intl do site: o valor não quebra de linha.
const R = 'R$ '

describe('dinheiro no formato brasileiro, a partir do texto da API', () => {
  it.each([
    ['1500.00', `${R}1.500,00`],
    ['0.50', `${R}0,50`],
    ['150', `${R}150,00`],
    ['150.5', `${R}150,50`],
    ['1234567.8', `${R}1.234.567,80`],
    ['999.99', `${R}999,99`],
    ['1000.00', `${R}1.000,00`],
    ['-150.00', `-${R}150,00`],
    ['0.00', `${R}0,00`],
  ])('%s vira %s', (texto, esperado) => {
    expect(reais(texto)).toBe(esperado)
  })

  it('sem valor mostra um traço', () => {
    expect(reais(null)).toBe('—')
  })

  it('texto que não é número aparece como veio, sem inventar valor', () => {
    expect(reais('abc')).toBe('abc')
  })
})

describe('valor digitado na forma da API, sem ponto flutuante', () => {
  it.each([
    ['1.500,00', '1500.00'],
    ['1500,00', '1500.00'],
    ['1500', '1500'],
    ['0,5', '0.5'],
    [' 2.000 ', '2000'],
    ['1.234.567,89', '1234567.89'],
    ['abc', 'abc'],
  ])('%s vai como %s', (digitado, esperado) => {
    expect(valorParaApi(digitado)).toBe(esperado)
  })

  it.each(['', '   '])('vazio vai como nulo', (digitado) => {
    expect(valorParaApi(digitado)).toBeNull()
  })
})

it('multiplica em centavos inteiros, sem perder precisão, e não adivinha valor malformado', () => {
  expect(vezes('120.00', 2)).toBe('240.00')
  expect(vezes('0.1', 3)).toBe('0.30')
  expect(vezes('90071992547409.93', 340)).toBe('30624477466119376.20')
  for (const ruim of ['', '1.500,00', '1.234', '-5', 'abc']) expect(vezes(ruim, 2)).toBeNull()
})

it('soma em centavos inteiros, sem perder precisão, e não adivinha valor malformado', () => {
  expect(somar('10.00', '20.00')).toBe('30.00')
  expect(somar('0.10', '0.2')).toBe('0.30')
  expect(somar('0.01', '0.02')).toBe('0.03')
  expect(somar('0.00', '0.00')).toBe('0.00')
  expect(somar('9007199254740993.01', '0.99')).toBe('9007199254740994.00')
  for (const ruim of ['', '1.500,00', '1.234', '-5', 'abc']) {
    expect(somar(ruim, '1.00')).toBeNull()
    expect(somar('1.00', ruim)).toBeNull()
  }
})
