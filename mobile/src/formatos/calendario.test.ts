import { deslocarMes, diaDaSemanaDe, foraDoLimite, semanasDoMes } from './calendario'

describe('o calendário de um mês', () => {
  it('põe cada dia na coluna da semana, de domingo a sábado', () => {
    const semanas = semanasDoMes({ ano: 2026, mes: 12 })
    expect(semanas[0]).toEqual([null, null, 1, 2, 3, 4, 5])
    expect(semanas.at(-1)).toEqual([27, 28, 29, 30, 31, null, null])
    expect(semanas.every((semana) => semana.length === 7)).toBe(true)
  })

  it('conta fevereiro de ano bissexto', () => {
    expect(semanasDoMes({ ano: 2028, mes: 2 }).flat().filter(Boolean)).toHaveLength(29)
    expect(semanasDoMes({ ano: 2027, mes: 2 }).flat().filter(Boolean)).toHaveLength(28)
  })

  it('diz o dia da semana e troca de ano ao passar de dezembro', () => {
    expect(diaDaSemanaDe('2026-12-26')).toBe(6)
    expect(deslocarMes({ ano: 2026, mes: 12 }, 1)).toEqual({ ano: 2027, mes: 1 })
  })

  it('o limite inclui o próprio dia e o próprio mês', () => {
    expect(foraDoLimite('2026-12-26', '2026-12-26', 'ate-hoje')).toBe(false)
    expect(foraDoLimite('2026-12-27', '2026-12-26', 'ate-hoje')).toBe(true)
    expect(foraDoLimite('2026-12-26', '2026-12-26', 'desde-hoje')).toBe(false)
    expect(foraDoLimite('2026-12-25', '2026-12-26', 'desde-hoje')).toBe(true)
    expect(foraDoLimite('2026-12', '2026-12-26', 'ate-hoje')).toBe(false)
    expect(foraDoLimite('2027-01', '2026-12-26', 'ate-hoje')).toBe(true)
    expect(foraDoLimite('2001-01-01', '2026-12-26', undefined)).toBe(false)
  })
})
