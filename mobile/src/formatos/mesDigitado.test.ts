import { mesDigitadoParaApi } from './data'

describe('mês digitado (RNF-16)', () => {
  it('troca "mm/aaaa" por "aaaa-mm", com um ou dois dígitos no mês', () => {
    expect(mesDigitadoParaApi('11/2026')).toBe('2026-11')
    expect(mesDigitadoParaApi(' 3/2026 ')).toBe('2026-03')
  })

  it('não confere o calendário', () => {
    expect(mesDigitadoParaApi('13/2026')).toBe('2026-13')
  })

  it('vazio e outro formato seguem como digitados', () => {
    expect(mesDigitadoParaApi('  ')).toBe('')
    expect(mesDigitadoParaApi('2026-11')).toBe('2026-11')
    expect(mesDigitadoParaApi('01/11/2026')).toBe('01/11/2026')
  })
})
