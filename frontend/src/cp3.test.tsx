import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { ADMIN, SEM_GOOGLE, erro, simularApi } from './test/api'

const RESUMO_VAZIO = { 'GET /notificacoes/resumo/': { nao_lidas: 0, mais_recente_id: null } }

function abrir(caminho = '/') {
  return render(
    <MemoryRouter initialEntries={[caminho]}>
      <App />
    </MemoryRouter>,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.removeItem('cm_tema')
})

describe('CP3: Moldura, Sino e Acesso', () => {
  it('exibe os textos do catálogo em /entrar e oculta "ou" sem Google configurado', async () => {
    simularApi({
      'GET /acesso/sessao/': erro(401, 'NAO_AUTENTICADO'),
      ...SEM_GOOGLE,
    })

    abrir('/entrar')

    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
    expect(
      screen.getByText('Governança financeira, aprovações e calendário da diretoria.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Acesso restrito a diretores convidados')).toBeInTheDocument()
    expect(screen.getByText('Use seu nome de usuário ou e-mail cadastrado.')).toBeInTheDocument()
    expect(screen.queryByText('ou')).not.toBeInTheDocument()
  })

  it('exibe o divisor "ou" em /entrar quando google_client_id está presente', async () => {
    simularApi({
      'GET /acesso/sessao/': erro(401, 'NAO_AUTENTICADO'),
      'GET /acesso/configuracao/': { google_client_id: 'google-client-teste' },
    })

    abrir('/entrar')

    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
    expect(screen.getByText('ou')).toBeInTheDocument()
  })

  it('não falha em jsdom sem ResizeObserver e exibe a pista quando há rolagem simulada', async () => {
    simularApi({
      'GET /acesso/sessao/': { usuario: ADMIN },
      ...SEM_GOOGLE,
      ...RESUMO_VAZIO,
    })

    const { unmount } = abrir('/')
    expect(await screen.findByText('Olá, Ana Admin')).toBeInTheDocument()
    expect(screen.queryByText('Mais módulos abaixo')).not.toBeInTheDocument()
    unmount()

    let disparar: (() => void) | null = null
    class ObservadorFalso {
      private callback: ResizeObserverCallback
      constructor(callback: ResizeObserverCallback) {
        this.callback = callback
      }
      observe(alvo: Element) {
        Object.defineProperty(alvo, 'scrollHeight', { configurable: true, value: 600 })
        Object.defineProperty(alvo, 'clientHeight', { configurable: true, value: 300 })
        Object.defineProperty(alvo, 'scrollTop', { configurable: true, value: 0 })
        disparar = () => this.callback([], this as unknown as ResizeObserver)
      }
      unobserve() {}
      disconnect() {}
    }
    vi.stubGlobal('ResizeObserver', ObservadorFalso)

    simularApi({
      'GET /acesso/sessao/': { usuario: ADMIN },
      ...SEM_GOOGLE,
      ...RESUMO_VAZIO,
    })

    abrir('/')
    expect(await screen.findByText('Olá, Ana Admin')).toBeInTheDocument()
    await waitFor(() => expect(disparar).not.toBeNull())

    act(() => {
      disparar?.()
    })
    expect(await screen.findByText('Mais módulos abaixo')).toBeInTheDocument()
  })

  it('usa botões do ds-ui na caixa do sino', async () => {
    simularApi({
      'GET /acesso/sessao/': { usuario: ADMIN },
      ...SEM_GOOGLE,
      ...RESUMO_VAZIO,
      'GET /notificacoes/?limite=20': { itens: [], tem_mais: true },
    })
    const user = userEvent.setup()

    abrir('/')
    await user.click(await screen.findByRole('button', { name: 'Notificações' }))

    expect(await screen.findByText('Nenhuma notificação.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Marcar todas como lidas' })).toHaveClass('ds-botao')
    expect(screen.getByRole('button', { name: 'Fechar' })).toHaveClass(
      'ds-botao',
      'ds-botao--fantasma',
    )
    expect(screen.getByRole('button', { name: 'Carregar mais' })).toHaveClass('ds-botao')
  })
})
