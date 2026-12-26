import { dataDoInicio, horaDoInicio, inicioParaApi } from './data'

describe('data e hora do evento, só como texto', () => {
  it.each([
    ['2026-12-12T19:30:00-03:00', '12/12/2026', '19:30'],
    ['2026-12-31T23:45:00+09:00', '31/12/2026', '23:45'],
    ['2027-01-01T00:05:00Z', '01/01/2027', '00:05'],
  ])('recorta %j sem deslocar o dia nem a hora', (inicio, data, hora) => {
    expect(dataDoInicio(inicio)).toBe(data)
    expect(horaDoInicio(inicio)).toBe(hora)
  })

  it('devolve o texto como veio quando não tem a forma esperada', () => {
    expect(dataDoInicio('amanhã')).toBe('amanhã')
    expect(horaDoInicio('amanhã')).toBe('')
  })

  it.each([
    ['20/12/2026', '19:30', '2026-12-20T19:30'],
    ['5/1/2027', '9:05', '2027-01-05T09:05'],
    [' 20/12/2026 ', ' 19:30 ', '2026-12-20T19:30'],
  ])('inicioParaApi(%j, %j) monta %j sem fuso', (data, hora, esperado) => {
    expect(inicioParaApi(data, hora)).toBe(esperado)
  })

  it.each([
    ['20/12/26', '19:30', '20/12/26 19:30'],
    ['20/12/2026', '1930', '20/12/2026 1930'],
    ['', '', ''],
    ['20/12/2026', '', '20/12/2026'],
  ])('fora do formato, inicioParaApi(%j, %j) manda o digitado à API', (data, hora, esperado) => {
    expect(inicioParaApi(data, hora)).toBe(esperado)
  })
})
