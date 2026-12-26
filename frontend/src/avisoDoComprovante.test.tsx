import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir } from './test/abrir'
import { simularApi } from './test/api'
import {
  COMO_ADMIN,
  MENSALIDADE,
  REFERENCIAS_DE_GASTOS,
  VAZIA,
  detalheDaCobranca,
  detalheDaSaida,
} from './test/dados'

// RF-186: quem anexa um comprovante lê, antes de escolher o arquivo, o que cobrir.

const AVISO =
  'Antes de anexar, cubra CPF, agência e conta, seus ou de outra pessoa. Deixe à vista a data, o valor, quem ' +
  'recebeu e o código da transação. O sistema não cobre nada, e o arquivo enviado não pode ser apagado nem ' +
  'trocado.'

const COBRANCA = {
  ...COMO_ADMIN,
  'GET /financeiro/cobrancas/c-1/': detalheDaCobranca('c-1', { acoes: ['registrar_pagamento'] }),
  'GET /financeiro/cobrancas/c-1/historico/': [],
}

function conferirAviso(formulario: HTMLElement, rotulo: string) {
  const aviso = within(formulario).getByText(AVISO)
  const campo = within(formulario).getByLabelText(rotulo)
  expect(aviso.compareDocumentPosition(campo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(campo).toHaveAccessibleDescription(AVISO)
}

afterEach(() => vi.unstubAllGlobals())

describe('aviso do comprovante', () => {
  it('aparece no pagamento da cobrança, e só quando há comprovante', async () => {
    simularApi(COBRANCA)
    const user = userEvent.setup()
    abrir('/cobrancas/c-1')
    await user.click(await screen.findByRole('button', { name: 'Registrar pagamento' }))

    const formulario = screen.getByRole('form', { name: 'Registrar pagamento' })
    conferirAviso(formulario, 'Comprovante (PDF ou imagem)')

    await user.selectOptions(within(formulario).getByLabelText('Forma'), 'EM_MAO')
    expect(screen.queryByText(AVISO)).not.toBeInTheDocument()
  })

  it('aparece na entrada', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/categorias/?natureza=ENTRADA': [MENSALIDADE],
      'GET /financeiro/entradas/resumo/': { total: '0.00', quantidade: 0 },
      'GET /financeiro/entradas/?limite=20': VAZIA,
    })
    abrir('/entradas')

    conferirAviso(await screen.findByRole('form', { name: 'Registrar entrada' }), 'Comprovante (opcional)')
  })

  it.each([
    ['enviar_recurso', 'Enviar recurso', 'Comprovante do envio (obrigatório)'],
    ['prestar_contas', 'Prestar contas', 'Comprovante (opcional)'],
    ['devolver_sobra', 'Devolver sobra', 'Comprovante (opcional)'],
  ])('aparece na saída, em %s', async (acao, botao, rotulo) => {
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/saidas/s1/': detalheDaSaida('s1', { acoes: [acao] }),
      'GET /financeiro/saidas/s1/historico/': [],
    })
    abrir('/saidas/s1')
    await userEvent.click(await screen.findByRole('button', { name: botao }))

    conferirAviso(screen.getByRole('form', { name: botao }), rotulo)
  })

  it('não aparece na cotação, que não é comprovante', async () => {
    simularApi({ ...COMO_ADMIN, 'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS })
    abrir('/gastos/novo')

    expect(await screen.findByLabelText('Cotação (PDF ou imagem, opcional)')).toBeInTheDocument()
    expect(screen.queryByText(AVISO)).not.toBeInTheDocument()
  })
})
