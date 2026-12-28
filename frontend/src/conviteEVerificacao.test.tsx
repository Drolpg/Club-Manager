import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir } from './test/abrir'
import { SEM_GOOGLE, erro, simularApi } from './test/api'

const SEM_SESSAO = { 'GET /acesso/sessao/': { usuario: null }, ...SEM_GOOGLE }
const CONSULTA = 'POST /acesso/convites/consultar/'
const semRede = () => {
  throw new TypeError('Failed to fetch')
}

afterEach(() => vi.unstubAllGlobals())

describe('convite', () => {
  it.each([
    ['a rede cai', semRede],
    ['a API falha', () => erro(503, 'INTERNAL_ERROR')],
    ['há tentativas demais', () => erro(429, 'MUITAS_TENTATIVAS')],
  ])('quando %s, não diz que o convite é inválido e deixa tentar de novo', async (_caso, falhar) => {
    let vezes = 0
    simularApi({ ...SEM_SESSAO, [CONSULTA]: () => (vezes++ === 0 ? falhar() : [204, null]) })
    abrir('/convite/abc')
    const tentar = await screen.findByRole('button', { name: 'Tentar de novo' })
    expect(screen.queryByText('Convite inválido ou expirado.')).not.toBeInTheDocument()
    expect(screen.queryByText(/Peça outro convite/)).not.toBeInTheDocument()

    await userEvent.click(tentar)
    expect(await screen.findByLabelText('Nome de usuário')).toBeInTheDocument()
  })

  it('o convite recusado pela API não oferece nova tentativa', async () => {
    simularApi({ ...SEM_SESSAO, [CONSULTA]: erro(404, 'CONVITE_INVALIDO') })
    abrir('/convite/abc')
    expect(await screen.findByText('Convite inválido ou expirado.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).not.toBeInTheDocument()
  })
})

describe('cadastro com o Google', () => {
  it('o e-mail da conta Google recusado diz o motivo, mesmo sem o campo dele na tela', async () => {
    let aoReceber: (resposta: { credential: string }) => void = () => {}
    const renderButton = vi.fn()
    const initialize = (opcoes: { callback: typeof aoReceber }) => {
      aoReceber = opcoes.callback
    }
    vi.stubGlobal('google', { accounts: { id: { initialize, renderButton } } })
    const motivo = 'Use um e-mail sem acento e sem letra de outro alfabeto.'
    simularApi({
      'GET /acesso/sessao/': { usuario: null },
      'GET /acesso/configuracao/': { google_client_id: 'id-do-clube' },
      [CONSULTA]: [204, null],
      'POST /acesso/cadastros/google/': erro(400, 'VALIDATION_ERROR', 'x', { email: [motivo] }),
    })
    abrir('/convite/abc')
    await screen.findByTestId('botao-google')
    await waitFor(() => expect(renderButton).toHaveBeenCalled())
    act(() => aoReceber({ credential: 'credencial-do-google' }))
    await screen.findByText(/Conta Google confirmada/)
    await userEvent.type(screen.getByLabelText('Nome'), 'Caio')
    await userEvent.type(screen.getByLabelText('Nome de usuário'), 'caio')
    await userEvent.type(screen.getByLabelText('Senha'), 'correta-bateria-grampo')
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(motivo)
  })
})

describe('verificação de e-mail', () => {
  const VERIFICAR = 'POST /acesso/verificacoes/'

  it.each([
    ['a rede cai', semRede],
    ['a API falha', () => erro(503, 'INTERNAL_ERROR')],
  ])('quando %s, deixa tentar de novo', async (_caso, falhar) => {
    let vezes = 0
    simularApi({ ...SEM_SESSAO, [VERIFICAR]: () => (vezes++ === 0 ? falhar() : [204, null]) })
    abrir('/verificar/abc')
    await userEvent.click(await screen.findByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText(/E-mail verificado/)).toBeInTheDocument()
  })

  it('o link recusado pela API leva a entrar, sem nova tentativa', async () => {
    simularApi({ ...SEM_SESSAO, [VERIFICAR]: erro(400, 'LINK_INVALIDO') })
    abrir('/verificar/abc')
    expect(await screen.findByText('Este link é inválido ou venceu.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).not.toBeInTheDocument()
    expect(screen.getByText(/Se você já usou este link, o e-mail está verificado/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'entrar' })).toHaveAttribute('href', '/entrar')
  })
})
