import { valorParaApi } from './dinheiro'

// O teclado numérico do aparelho mostra o ponto, e quem o usa como decimal não pode ter o valor multiplicado.
describe('valor digitado com ponto decimal', () => {
  it.each([
    ['150.00', '150.00'],
    ['10.5', '10.5'],
    ['0.50', '0.50'],
    [' 99.9 ', '99.9'],
  ])('%s vai como %s', (digitado, esperado) => {
    expect(valorParaApi(digitado)).toBe(esperado)
  })
})

describe('ponto como separador de milhar', () => {
  it.each([
    ['1.500', '1500'],
    ['150.000', '150000'],
    ['1.234.567', '1234567'],
    ['1.234.567,89', '1234567.89'],
    ['-1.500,00', '-1500.00'],
  ])('%s vai como %s', (digitado, esperado) => {
    expect(valorParaApi(digitado)).toBe(esperado)
  })
})

// Ambíguo ou malformado não é adivinhado: segue como foi digitado, e a API recusa no campo.
describe('valor ambíguo ou malformado', () => {
  it.each([
    '1.50.00',
    '15.00,5',
    '1,2,3',
    '1,500.00',
    '1.5000',
    '0.500',
    '01.500',
    '1500.000',
    '1.500,',
    '.500',
  ])('%s segue como foi digitado', (digitado) => {
    expect(valorParaApi(digitado)).toBe(digitado)
  })
})
