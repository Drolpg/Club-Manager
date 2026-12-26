import { dataDaApi, dataDeHoje, dataOpcionalParaApi, dataParaApi } from './data'

describe('formatos de data', () => {
  it.each([
    ['09/12/2026', '2026-12-09'],
    ['9/12/2026', '2026-12-09'],
    ['09/2/2026', '2026-02-09'],
    ['9/2/2026', '2026-02-09'],
    ['  09/12/2026  ', '2026-12-09'],
    ['', ''],
    ['   ', ''],
    ['31/02/2026', '2026-02-31'],
    ['abc', 'abc'],
    ['2026-12-09', '2026-12-09'],
    ['09/12/26', '09/12/26'],
  ])('dataParaApi(%j) devolve %j sem validar calendário nem calcular prazo', (entrada, esperado) => {
    expect(dataParaApi(entrada)).toBe(esperado)
  })

  it.each([
    ['', undefined],
    ['   ', undefined],
    ['09/12/2026', '2026-12-09'],
    ['9/2/2026', '2026-02-09'],
    ['invalida', 'invalida'],
  ])('dataOpcionalParaApi(%j) devolve %j', (entrada, esperado) => {
    expect(dataOpcionalParaApi(entrada)).toBe(esperado)
  })

  it('dataDeHoje formata uma data fixa sem depender do relógio', () => {
    expect(dataDeHoje(new Date(2026, 11, 9))).toBe('09/12/2026')
    expect(dataDeHoje(new Date(2026, 0, 5))).toBe('05/01/2026')
  })

  it.each([
    ['2026-12-09', '09/12/2026'],
    ['2026-01-05', '05/01/2026'],
    ['texto-qualquer', 'texto-qualquer'],
  ])('dataDaApi(%j) troca apenas texto sem desvio de fuso', (entrada, esperado) => {
    expect(dataDaApi(entrada)).toBe(esperado)
  })
})
