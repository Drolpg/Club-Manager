import { fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { simularApi } from './test/api'
import { COMO_ADMIN, detalheDaCobranca } from './test/dados'
import { abrirComEndereco } from './test/navegar'

const A_MAO = 'Não foi possível copiar. O código está selecionado: copie-o à mão.'

function comAreaDeTransferencia(area: unknown) {
  Object.defineProperty(navigator, 'clipboard', { value: area, configurable: true })
}

async function copiar() {
  simularApi({
    ...COMO_ADMIN,
    'GET /financeiro/cobrancas/x1/': detalheDaCobranca('x1', { acoes: ['registrar_pagamento'] }),
    'GET /financeiro/cobrancas/x1/historico/': [],
  })
  abrirComEndereco('/cobrancas/x1')
  fireEvent.click(await screen.findByRole('button', { name: 'Copiar código Pix' }))
}

function selecionado() {
  const campo = screen.getByLabelText<HTMLInputElement>('Pix copia e cola')
  return document.activeElement === campo && campo.selectionStart === 0 && campo.selectionEnd === 6
}

afterEach(() => {
  vi.unstubAllGlobals()
  Reflect.deleteProperty(navigator, 'clipboard')
})

describe('cópia do código Pix', () => {
  it('só diz que copiou depois que o navegador copiou', async () => {
    let concluir = () => {}
    comAreaDeTransferencia({ writeText: () => new Promise<void>((pronto) => (concluir = pronto)) })
    await copiar()
    expect(screen.queryByText('Código Pix copiado.')).not.toBeInTheDocument()
    concluir()
    expect(await screen.findByText('Código Pix copiado.')).toBeInTheDocument()
    expect(screen.queryByText(A_MAO)).not.toBeInTheDocument()
  })

  it.each([
    ['o navegador não tem área de transferência', undefined],
    ['o navegador recusa', { writeText: () => Promise.reject(new Error('negado')) }],
  ])('se %s, a pessoa vê o código selecionado para copiar', async (_caso, area) => {
    comAreaDeTransferencia(area)
    await copiar()
    expect(await screen.findByText(A_MAO)).toBeInTheDocument()
    expect(screen.queryByText('Código Pix copiado.')).not.toBeInTheDocument()
    expect(selecionado()).toBe(true)
  })
})
