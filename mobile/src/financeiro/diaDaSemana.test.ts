// A API conta os dias da semana como a semana ISO: 1 é segunda-feira e 7 é domingo.
import { nomeDoDiaDaSemana, vencimentoDaRecorrencia } from './rotulos'

it.each([
  [1, 'segunda-feira'],
  [2, 'terça-feira'],
  [3, 'quarta-feira'],
  [4, 'quinta-feira'],
  [5, 'sexta-feira'],
  [6, 'sábado'],
  [7, 'domingo'],
])('o dia %s é %s', (dia, nome) => {
  expect(nomeDoDiaDaSemana(dia)).toBe(nome)
})

it.each([
  ['SEMANAL', 5, null, ['Semanal', 'sexta-feira']],
  ['MENSAL', 5, null, ['Mensal', 'Dia 5']],
  ['ANUAL', 15, 3, ['Anual', 'Dia 15', 'Mês 3']],
])('a %s diz quando vence', (periodicidade, dia_vencimento, mes_vencimento, partes) => {
  expect(vencimentoDaRecorrencia({ periodicidade, dia_vencimento, mes_vencimento })).toEqual(partes)
})
