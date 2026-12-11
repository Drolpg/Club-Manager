import {
  agruparPorDia,
  deslocarMes,
  diaDaSemana,
  diaDeHoje,
  mesDaData,
  mesParaApi,
  nomeDoMes,
} from './agenda'

const item = (id: string, inicio: string) => ({
  id,
  titulo: id,
  inicio,
  local: 'Sede',
  categoria_nome: 'Jogo',
  situacao: 'PUBLICADO',
})

describe('agenda do mês', () => {
  it('lê o mês e o dia do aparelho', () => {
    const agora = new Date(2026, 11, 15, 12, 0)
    expect(mesDaData(agora)).toEqual({ ano: 2026, mes: 12 })
    expect(diaDeHoje(agora)).toBe('2026-12-15')
    expect(diaDeHoje(new Date(2027, 0, 5, 8, 0))).toBe('2027-01-05')
  })

  it('troca de mês nos dois sentidos, inclusive na virada do ano', () => {
    expect(deslocarMes({ ano: 2026, mes: 12 }, 1)).toEqual({ ano: 2027, mes: 1 })
    expect(deslocarMes({ ano: 2027, mes: 1 }, -1)).toEqual({ ano: 2026, mes: 12 })
    expect(deslocarMes({ ano: 2026, mes: 6 }, -1)).toEqual({ ano: 2026, mes: 5 })
    expect(deslocarMes({ ano: 2026, mes: 1 }, 13)).toEqual({ ano: 2027, mes: 2 })
  })

  it('monta o mês da API e o nome do mês', () => {
    expect(mesParaApi({ ano: 2026, mes: 3 })).toBe('2026-03')
    expect(mesParaApi({ ano: 2026, mes: 12 })).toBe('2026-12')
    expect(nomeDoMes({ ano: 2026, mes: 12 })).toBe('dezembro de 2026')
    expect(nomeDoMes({ ano: 2027, mes: 3 })).toBe('março de 2027')
  })

  it.each([
    ['2026-12-13', 'Dom'],
    ['2026-12-14', 'Seg'],
    ['2026-12-15', 'Ter'],
    ['2026-12-16', 'Qua'],
    ['2026-12-17', 'Qui'],
    ['2026-12-18', 'Sex'],
    ['2026-12-12', 'Sáb'],
    ['2028-02-29', 'Ter'],
  ])('o dia da semana de %s é %s', (dia, esperado) => {
    expect(diaDaSemana(dia)).toBe(esperado)
  })

  it('agrupa por dia na ordem da API', () => {
    const grupos = agruparPorDia([
      item('a', '2026-12-05T10:00:00-03:00'),
      item('b', '2026-12-12T19:30:00-03:00'),
      item('c', '2026-12-12T21:00:00-03:00'),
      item('d', '2026-12-20T09:00:00-03:00'),
    ])
    expect(grupos.map((grupo) => [grupo.dia, grupo.itens.map((i) => i.id)])).toEqual([
      ['2026-12-05', ['a']],
      ['2026-12-12', ['b', 'c']],
      ['2026-12-20', ['d']],
    ])
    expect(agruparPorDia([])).toEqual([])
  })
})
