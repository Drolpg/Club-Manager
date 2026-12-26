import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BrowserRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { ADMIN, simularApi } from './test/api'
import { VAZIA, detalheDaCobranca } from './test/dados'
import { abrirComEndereco } from './test/navegar'

type Google = { callback: (resposta: { credential: string }) => void }

/** A API com a sessão de verdade: ninguém logado até entrar, e de novo ninguém depois de sair. */
function comLogin() {
  let logado = false
  const entrar = () => {
    logado = true
    return { usuario: ADMIN }
  }
  return simularApi({
    'GET /acesso/sessao/': () => ({ usuario: logado ? ADMIN : null }),
    'GET /acesso/configuracao/': { google_client_id: 'cliente-de-teste' },
    'GET /notificacoes/resumo/': { nao_lidas: 0, mais_recente_id: null },
    'POST /acesso/sessao/': entrar,
    'POST /acesso/sessao/google/': entrar,
    'DELETE /acesso/sessao/': () => {
      logado = false
      return [204, null]
    },
    'GET /financeiro/cobrancas/?situacao=PAGA&limite=20': VAZIA,
    'GET /financeiro/cobrancas/x1/': detalheDaCobranca('x1'),
    'GET /financeiro/cobrancas/x1/historico/': [],
  })
}

async function entrarComSenha() {
  await userEvent.type(await screen.findByLabelText('Nome de usuário ou e-mail'), 'ana')
  await userEvent.type(screen.getByLabelText('Senha'), 'uma-senha-comprida')
  await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
}

afterEach(() => {
  vi.unstubAllGlobals()
  delete (window as { google?: unknown }).google
})

describe('depois de entrar, a pessoa volta ao endereço pedido', () => {
  it.each(['/cobrancas/x1', '/cobrancas?situacao=PAGA'])('com senha: %s', async (pedido) => {
    comLogin()
    const endereco = abrirComEndereco(pedido)
    await waitFor(() => expect(endereco()).toBe('/entrar'))
    await entrarComSenha()
    await waitFor(() => expect(endereco()).toBe(pedido))
  })

  it('com o Google', async () => {
    let google: Google | undefined
    Object.assign(window, {
      google: {
        accounts: { id: { initialize: (opcoes: Google) => (google = opcoes), renderButton: vi.fn() } },
      },
    })
    comLogin()
    const endereco = abrirComEndereco('/cobrancas/x1')
    await waitFor(() => expect(google).toBeDefined())
    await act(async () => google!.callback({ credential: 'cabeca.corpo.assinatura' }))
    await waitFor(() => expect(endereco()).toBe('/cobrancas/x1'))
  })

  it('a tela de entrar não fica no histórico: "Voltar" vai ao destino fixo', async () => {
    comLogin()
    abrirComEndereco('/cobrancas/x1')
    await entrarComSenha()
    await screen.findByRole('heading', { level: 1, name: 'Mensalidade x1' })
    expect(screen.getByRole('link', { name: 'Voltar às cobranças' })).toBeInTheDocument()
  })

  it('quem abre a tela de entrar vai ao Início', async () => {
    comLogin()
    const endereco = abrirComEndereco('/entrar')
    await entrarComSenha()
    await waitFor(() => expect(endereco()).toBe('/'))
  })

  it('o endereço some ao sair: quem entra depois vai ao Início', async () => {
    comLogin()
    const endereco = abrirComEndereco('/cobrancas/x1')
    await entrarComSenha()
    await screen.findByRole('heading', { level: 1, name: 'Mensalidade x1' })
    await userEvent.click(screen.getByRole('button', { name: 'Sair' }))
    await waitFor(() => expect(endereco()).toBe('/entrar'))
    // O endereço inteiro: a chave que o roteador sorteia pode trazer "x1" por acaso.
    expect(JSON.stringify(window.history.state)).not.toContain('/cobrancas/x1')
    await entrarComSenha()
    await waitFor(() => expect(endereco()).toBe('/'))
  })

  it.each([
    '//outro.example',
    'https://outro.example/',
    '/\\outro.example',
    '/.//outro.example',
    'javascript:alert(1)',
    '/redefinir-senha/abc',
  ])('um destino forjado no histórico leva ao Início: %s', async (destino) => {
    comLogin()
    window.history.replaceState({ usr: { destino }, key: 'forjado', idx: 0 }, '', '/entrar')
    render(
      <BrowserRouter>
        <App />
      </BrowserRouter>,
    )
    await entrarComSenha()
    await waitFor(() => expect(window.location.pathname).toBe('/'))
    expect(window.location.host).toBe('localhost:3000')
    cleanup()
  })

  it('um endereço de fora na própria barra não vira destino', async () => {
    comLogin()
    const endereco = abrirComEndereco('/entrar?destino=https://outro.example')
    await entrarComSenha()
    await waitFor(() => expect(endereco()).toBe('/'))
  })
})
