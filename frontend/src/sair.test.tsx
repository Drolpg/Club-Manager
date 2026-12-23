import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir } from './test/abrir'
import { erro, simularApi } from './test/api'
import { COMO_ADMIN } from './test/dados'
import { segurar } from './test/segurar'

// RF-011: a tela só diz que a pessoa saiu quando a sessão acabou mesmo.

const SAIR = 'DELETE /acesso/sessao/'
const AVISO = 'Não foi possível sair. Tente de novo.'
const PAGINA = {
  ...COMO_ADMIN,
  'GET /notificacoes/preferencias/': { aviso_na_tela: true, email_informativos: true },
}

function semRede(): never {
  throw new TypeError('Failed to fetch')
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('sair', () => {
  it.each([
    ['a rede cai', semRede],
    ['a API falha', erro(500, 'INTERNAL_ERROR')],
    ['a API recusa o pedido', erro(403, 'CSRF_FAILED')],
  ])('continua logada e avisa quando %s', async (_quando, resposta) => {
    simularApi({ ...PAGINA, [SAIR]: resposta })
    const user = userEvent.setup()
    abrir('/preferencias')

    await user.click(await screen.findByRole('button', { name: 'Sair' }))

    expect(await screen.findByText(AVISO)).toHaveAttribute('role', 'alert')
    expect(screen.getByText('Olá, Ana Admin')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Entrar' })).not.toBeInTheDocument()
  })

  it('a segunda tentativa tira o aviso e sai', async () => {
    let tentativas = 0
    simularApi({ ...PAGINA, [SAIR]: () => (++tentativas === 1 ? erro(503, 'INTERNAL_ERROR') : [204, null]) })
    const user = userEvent.setup()
    abrir('/preferencias')
    await user.click(await screen.findByRole('button', { name: 'Sair' }))
    await screen.findByText(AVISO)
    const { soltar } = segurar(SAIR)

    await user.click(screen.getByRole('button', { name: 'Sair' }))

    await waitFor(() => expect(screen.queryByText(AVISO)).not.toBeInTheDocument())
    expect(screen.getByRole('button', { name: 'Sair' })).toBeDisabled()
    soltar()
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
  })

  it('a sessão que já tinha acabado também leva à tela de entrar', async () => {
    simularApi({ ...PAGINA, [SAIR]: erro(401, 'NOT_AUTHENTICATED') })
    const user = userEvent.setup()
    abrir('/preferencias')

    await user.click(await screen.findByRole('button', { name: 'Sair' }))

    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
  })
})
