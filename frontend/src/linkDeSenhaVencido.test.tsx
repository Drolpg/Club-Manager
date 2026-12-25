import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir } from './test/abrir'
import { SEM_GOOGLE, erro, simularApi } from './test/api'

const SEM_SESSAO = { 'GET /acesso/sessao/': { usuario: null }, ...SEM_GOOGLE }

afterEach(() => vi.unstubAllGlobals())

describe('link de senha', () => {
  async function trocar(resposta: unknown) {
    simularApi({ ...SEM_SESSAO, 'POST /acesso/senhas/redefinir/': resposta })
    abrir('/redefinir-senha/id.token')
    await userEvent.type(await screen.findByLabelText('Nova senha'), 'outra-senha-comprida')
    await userEvent.click(screen.getByRole('button', { name: 'Trocar a senha' }))
    await screen.findByRole('alert')
  }

  it('vencido, leva a pedir outro', async () => {
    await trocar(erro(400, 'LINK_INVALIDO'))
    expect(screen.getByRole('alert')).toHaveTextContent('Este link é inválido ou venceu.')
    expect(screen.queryByLabelText('Nova senha')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('link', { name: 'Pedir outro link' }))
    expect(await screen.findByRole('heading', { name: 'Recuperar a senha' })).toBeInTheDocument()
  })

  it.each([
    ['senha recusada', erro(400, 'VALIDATION_ERROR', 'x', { senha: ['Senha muito comum.'] })],
    ['falha da API', erro(503, 'INTERNAL_ERROR')],
  ])('com %s, a pessoa continua no formulário', async (_caso, resposta) => {
    await trocar(resposta)
    expect(screen.getByLabelText('Nova senha')).toHaveValue('outra-senha-comprida')
    expect(screen.queryByRole('link', { name: 'Pedir outro link' })).not.toBeInTheDocument()
  })
})
