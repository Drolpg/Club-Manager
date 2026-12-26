// O selo de uma situação tem a mesma cor no app e no site. Em aberto dentro do prazo não pede nada de
// ninguém: com a cor do clube, num clube vermelho, parecia erro.
import { tomDaSituacaoDoEvento } from '@/eventos/rotulos'
import {
  tomDaSituacaoDaCobranca,
  tomDaSituacaoDaSaida,
  tomDoEstadoDoLancamento,
} from '@/financeiro/rotulos'

it.each([
  ['cobrança aberta', tomDaSituacaoDaCobranca('ABERTA'), 'neutro'],
  ['lançamento em aberto', tomDoEstadoDoLancamento('EM_ABERTO'), 'neutro'],
  ['cobrança cancelada', tomDaSituacaoDaCobranca('CANCELADA'), 'erro'],
  ['saída cancelada', tomDaSituacaoDaSaida('CANCELADA'), 'erro'],
  ['cobrança renegociada', tomDaSituacaoDaCobranca('RENEGOCIADA'), 'neutro'],
  ['evento em aprovação', tomDaSituacaoDoEvento('EM_APROVACAO'), 'aviso'],
])('%s', (_nome, tom, esperado) => {
  expect(tom).toBe(esperado)
})
