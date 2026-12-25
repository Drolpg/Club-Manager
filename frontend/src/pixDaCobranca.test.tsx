import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { simularApi } from './test/api'
import { COMO_ADMIN, detalheDaCobranca } from './test/dados'
import { abrirComEndereco } from './test/navegar'

async function abrirCobranca(extra: Record<string, unknown>) {
  simularApi({
    ...COMO_ADMIN,
    'GET /financeiro/cobrancas/x1/': detalheDaCobranca('x1', extra),
    'GET /financeiro/cobrancas/x1/historico/': [],
  })
  abrirComEndereco('/cobrancas/x1')
  await screen.findByRole('heading', { level: 1, name: 'Mensalidade x1' })
}

afterEach(() => vi.unstubAllGlobals())

describe('Pix da cobrança', () => {
  it.each([
    ['PAGA', []],
    ['ISENTA', []],
    ['CANCELADA', []],
    ['EM_VALIDACAO', ['validar_pagamento']],
    ['ABERTA', ['cancelar']],
  ])('não aparece em %s quando a API não libera o pagamento', async (situacao, acoes) => {
    await abrirCobranca({ situacao, acoes })
    expect(screen.queryByLabelText('Pix copia e cola')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Copiar código Pix' })).not.toBeInTheDocument()
    expect(screen.queryByText(/pix@clube\.org\.br/)).not.toBeInTheDocument()
  })

  it.each(['ABERTA', 'ATRASADA'])('aparece em %s quando a API libera o pagamento', async (situacao) => {
    await abrirCobranca({ situacao, acoes: ['registrar_pagamento'] })
    expect(screen.getByLabelText('Pix copia e cola')).toHaveValue('000201')
    expect(screen.getByRole('button', { name: 'Copiar código Pix' })).toBeInTheDocument()
  })

  it('diz o que fazer depois de pagar', async () => {
    await abrirCobranca({ acoes: ['registrar_pagamento'] })
    expect(
      screen.getByText('Depois de pagar, registre o pagamento com o comprovante.'),
    ).toBeInTheDocument()
  })
})
