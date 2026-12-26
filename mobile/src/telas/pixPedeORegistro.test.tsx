// Quem só paga por Pix continua devendo: o cartão diz que falta registrar o pagamento com o comprovante.
import { act, screen, within } from '@testing-library/react-native'
import { router } from 'expo-router'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { apiFinanceiroFalsa, detalheDaCobranca, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const ID = '0190e000-0000-7000-8000-000000000099'
const AVISO =
  'Depois de pagar, registre o pagamento com o comprovante. Sem o registro, a cobrança continua ' +
  'sem pagamento.'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

async function abrirCobranca(acoes: string[]) {
  await abrirApp(
    apiFinanceiroFalsa(
      rotasBaseFinanceiro({
        [`GET /api/v1/financeiro/cobrancas/${ID}/`]: () => json(200, detalheDaCobranca({ id: ID, acoes })),
        [`GET /api/v1/financeiro/cobrancas/${ID}/historico/`]: () => json(200, []),
      }),
    ),
  )
  await screen.findByText(/^Olá/)
  await act(async () => router.push(`/cobranca/${ID}`))
}

it('o cartão do Pix diz que, depois de pagar, falta registrar com o comprovante', async () => {
  await abrirCobranca(['registrar_pagamento'])

  expect(within(await screen.findByTestId('cartao-pix')).getByText(AVISO)).toBeOnTheScreen()
})

it('sem como registrar o pagamento, não há Pix nem aviso', async () => {
  await abrirCobranca(['questionar'])

  await screen.findByRole('button', { name: 'Questionar' })
  expect(screen.queryByText(AVISO)).toBeNull()
})
