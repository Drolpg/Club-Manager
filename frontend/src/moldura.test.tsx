import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { MARCA_PADRAO_NEUTRA } from './api/marca'
import { ADMIN, DIRETOR, SEM_GOOGLE, simularApi } from './test/api'
import { Botao, Cartao, CartaoMetrica, EstadoVazio, Modal, SeloDeSituacao, Tabela } from './ui'

const RESUMO = { 'GET /notificacoes/resumo/': { nao_lidas: 0, mais_recente_id: null } }

function abrir(caminho = '/') {
  return render(
    <MemoryRouter initialEntries={[caminho]}>
      <App />
    </MemoryRouter>,
  )
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.removeItem('cm_tema')
})

describe('Moldura responsiva e navegação de marca', () => {
  it(
    'CA-24: controla abertura e fechamento da gaveta com aria-expanded, Escape e clique em link',
    async () => {
    simularApi({
      'GET /acesso/sessao/': { usuario: ADMIN },
      ...SEM_GOOGLE,
      ...RESUMO,
    })
    const user = userEvent.setup()

    abrir('/')

    const botaoMenu = await screen.findByRole('button', { name: 'Abrir menu' })
    expect(botaoMenu).toHaveAttribute('aria-expanded', 'false')
    expect(botaoMenu).toHaveAttribute('aria-controls', 'menu-lateral')

    await user.click(botaoMenu)
    expect(botaoMenu).toHaveAttribute('aria-expanded', 'true')
    const lateral = document.getElementById('menu-lateral')
    expect(lateral).toHaveClass('aberta')

    await user.keyboard('{Escape}')
    expect(botaoMenu).toHaveAttribute('aria-expanded', 'false')
    expect(lateral).not.toHaveClass('aberta')

    await user.click(botaoMenu)
    expect(botaoMenu).toHaveAttribute('aria-expanded', 'true')
    await user.click(screen.getByRole('link', { name: 'Preferências' }))
    expect(botaoMenu).toHaveAttribute('aria-expanded', 'false')
  })

  it(
    'CA-25: exibe Personalização para admin e para diretor com marca.gerenciar, ocultando para os demais',
    async () => {
    simularApi({
      'GET /acesso/sessao/': { usuario: { ...DIRETOR, tem_cargo: true } },
      'GET /permissoes/minhas/': {
        cargo: { id: 'c-1', nome: 'Comunicação', ativo: true },
        setores: [],
        permissoes: [],
      },
      ...SEM_GOOGLE,
      ...RESUMO,
    })

    const { unmount } = abrir('/')
    expect(await screen.findByText('Olá, Bia Diretora.')).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Personalização' })).not.toBeInTheDocument()
    unmount()

    simularApi({
      'GET /acesso/sessao/': { usuario: { ...DIRETOR, tem_cargo: true } },
      'GET /permissoes/minhas/': {
        cargo: { id: 'c-1', nome: 'Comunicação', ativo: true },
        setores: [],
        permissoes: [{ codigo: 'marca.gerenciar', nome: 'Gerenciar marca', origens: [] }],
      },
      ...SEM_GOOGLE,
      ...RESUMO,
    })

    abrir('/')
    const nav = await screen.findByRole('navigation', { name: 'Personalização' })
    expect(within(nav).getByRole('link', { name: 'Personalização' })).toHaveAttribute(
      'href',
      '/admin/marca',
    )
  })

  it('CA-22: permite alternar entre claro, escuro e neutro na Moldura', async () => {
    simularApi({
      'GET /acesso/sessao/': { usuario: DIRETOR },
      ...SEM_GOOGLE,
      ...RESUMO,
    })
    const user = userEvent.setup()

    abrir('/')
    const grupo = await screen.findByRole('group', { name: 'Tema visual' })
    const escuro = within(grupo).getByRole('button', { name: 'Escuro' })
    await user.click(escuro)

    expect(escuro).toHaveAttribute('aria-pressed', 'true')
    expect(document.documentElement.dataset.tema).toBe('escuro')
    expect(localStorage.getItem('cm_tema')).toBe('escuro')
  })
})

describe('foco ao fechar a gaveta', () => {
  it.each([
    ['pelo "X"', () => screen.getByRole('button', { name: 'Fechar menu' })],
    ['ao escolher um item', () => screen.getByRole('link', { name: 'Preferências' })],
  ])('%s, volta ao botão do menu', async (_, alvo) => {
    simularApi({ 'GET /acesso/sessao/': { usuario: ADMIN }, ...SEM_GOOGLE, ...RESUMO })
    const user = userEvent.setup()
    abrir('/perfil')
    const botaoMenu = await screen.findByRole('button', { name: 'Abrir menu' })
    await user.click(botaoMenu)
    await user.click(alvo())
    expect(botaoMenu).toHaveAttribute('aria-expanded', 'false')
    expect(botaoMenu).toHaveFocus()
  })
})

describe('Menu no desenho do modelo', () => {
  it('cada item tem o seu ícone fora da leitura, e o grupo Geral perde só o título', async () => {
    simularApi({ 'GET /acesso/sessao/': { usuario: ADMIN }, ...SEM_GOOGLE, ...RESUMO })
    abrir('/perfil')

    const geral = await screen.findByRole('navigation', { name: 'Início' })
    expect(within(geral).getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Início',
      'Relatórios',
      'Meu perfil',
      'Preferências',
      'Aplicativo',
    ])
    expect(screen.queryByText('Geral')).not.toBeInTheDocument()
    expect(geral).toHaveTextContent(/^InícioRelatóriosMeu perfilPreferênciasAplicativo$/)
    const menu = document.getElementById('menu-lateral')!
    const itens = within(menu)
      .getAllByRole('navigation')
      .flatMap((nav) => within(nav).getAllByRole('link'))
    for (const link of itens) {
      expect(link.querySelectorAll('svg[aria-hidden="true"]')).toHaveLength(1)
    }
    expect(within(geral).getByRole('link', { name: 'Meu perfil' })).toHaveAttribute('aria-current', 'page')
  })

  it('o ícone que o clube enviou para o módulo vale para os itens dele', async () => {
    const icones = { ...MARCA_PADRAO_NEUTRA.icones, financeiro: 'https://clube.example/financeiro.png' }
    simularApi({
      'GET /acesso/sessao/': { usuario: ADMIN },
      ...SEM_GOOGLE,
      ...RESUMO,
      'GET /marca/': { ...MARCA_PADRAO_NEUTRA, icones },
    })
    abrir('/perfil')

    const financeiro = await screen.findByRole('navigation', { name: 'Financeiro' })
    await waitFor(() =>
      expect(
        within(financeiro).getByRole('link', { name: 'Cobranças' }).querySelector('img'),
      ).toHaveAttribute('src', 'https://clube.example/financeiro.png'),
    )
    const eventos = screen.getByRole('navigation', { name: 'Eventos' })
    expect(eventos.querySelector('img')).toBeNull()
  })

  it('a faixa do alto só ganha fundo depois de rolar', async () => {
    simularApi({ 'GET /acesso/sessao/': { usuario: ADMIN }, ...SEM_GOOGLE, ...RESUMO })
    const ouvir = vi.spyOn(window, 'addEventListener')
    abrir('/perfil')
    // A moldura é montada de novo quando a sessão chega: só conta o ouvinte ligado daqui em diante.
    ouvir.mockClear()
    const faixa = await screen.findByRole('banner')
    expect(faixa).not.toHaveClass('rolado')
    // O React mostra a faixa antes de ligar o ouvinte: rolar nesse intervalo não chegaria a ele.
    await waitFor(() =>
      expect(ouvir).toHaveBeenCalledWith('scroll', expect.any(Function), expect.anything()),
    )
    act(() => {
      vi.stubGlobal('scrollY', 40)
      window.dispatchEvent(new Event('scroll'))
    })
    expect(faixa).toHaveClass('rolado')
  })
})

describe('Componentes do Design System (src/ui)', () => {
  it('renderiza Cartao, CartaoMetrica, SeloDeSituacao, Tabela, Botao, EstadoVazio e Modal', async () => {
    const aoFechar = vi.fn()
    const user = userEvent.setup()

    render(
      <div>
        <Cartao titulo="Resumo" subtitulo="Dados do mês" acoes={<Botao variante="primario">Ação</Botao>}>
          <CartaoMetrica rotulo="Saldo" valor="R$ 100,00" detalhe="Atualizado" destaque="ok" />
          <SeloDeSituacao tom="marca">Ativo</SeloDeSituacao>
          <Tabela>
            <table>
              <tbody>
                <tr>
                  <td>Linha</td>
                </tr>
              </tbody>
            </table>
          </Tabela>
          <EstadoVazio titulo="Sem itens" descricao="Nenhum registro." acao={<Botao>Criar</Botao>} />
        </Cartao>
        <Modal aberto titulo="Confirmar" aoFechar={aoFechar}>
          <p>Conteúdo</p>
        </Modal>
      </div>,
    )

    expect(screen.getByRole('heading', { name: 'Resumo' })).toBeInTheDocument()
    expect(screen.getByText('R$ 100,00')).toBeInTheDocument()
    expect(screen.getByText('Ativo')).toBeInTheDocument()
    expect(screen.getByText('Sem itens')).toBeInTheDocument()
    const dialogo = screen.getByRole('dialog', { name: 'Confirmar' })
    expect(dialogo).toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(aoFechar).toHaveBeenCalledTimes(1)
  })
})

describe('Pista de rolagem da navegação', () => {
  it('não falha em jsdom sem ResizeObserver e exibe a pista quando há rolagem simulada', async () => {
    simularApi({
      'GET /acesso/sessao/': { usuario: ADMIN },
      ...SEM_GOOGLE,
      ...RESUMO,
    })

    const { unmount } = abrir('/')
    expect(await screen.findByText('Olá, Ana Admin.')).toBeInTheDocument()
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
      ...RESUMO,
    })

    abrir('/')
    expect(await screen.findByText('Olá, Ana Admin.')).toBeInTheDocument()
    await waitFor(() => expect(disparar).not.toBeNull())

    act(() => {
      disparar?.()
    })
    expect(await screen.findByText('Mais módulos abaixo')).toBeInTheDocument()
  })
})

describe('Estilos do clube no seletor', () => {
  const estilo = (final: string, nome: string, base: 'claro' | 'escuro', cor: string) => ({
    id: `01890a5d-ac96-774b-bcce-b302099a805${final}`,
    nome,
    base,
    cor,
    tokens: MARCA_PADRAO_NEUTRA.temas[base],
    marca_no_destaque: '#688BEB',
  })
  const comMarca = (marca: object) =>
    simularApi({
      'GET /acesso/sessao/': { usuario: DIRETOR },
      'GET /marca/': { ...MARCA_PADRAO_NEUTRA, ...marca },
      ...SEM_GOOGLE,
      ...RESUMO,
    })

  it('mostra os estilos abaixo dos temas, com o fundo escrito, e diz qual está escolhido', async () => {
    comMarca({
      estilos: [
        estilo('1', 'Centenário', 'escuro', '#6D28D9'),
        estilo('2', '<b>Copa</b>', 'claro', '#0369A1'),
      ],
    })
    const user = userEvent.setup()
    abrir('/perfil')
    const grupo = await screen.findByRole('group', { name: 'Estilos do clube' })
    const [primeiro, segundo] = within(grupo).getAllByRole('button')
    expect(primeiro).toHaveAccessibleName('Centenário Estilo do clube, fundo escuro')
    // O nome é texto: a marcação aparece escrita, e não vira HTML.
    expect(segundo).toHaveAccessibleName('<b>Copa</b> Estilo do clube, fundo claro')
    expect(segundo.querySelector('b')).toBeNull()

    segundo.focus()
    await user.keyboard(' ')
    expect(segundo).toHaveFocus()
    expect(screen.getAllByRole('button', { pressed: true })).toEqual([segundo])
    expect(within(screen.getByRole('group', { name: 'Tema visual' })).getAllByRole('button')).toHaveLength(3)
  })

  it.each([
    ['sem estilo ativo', { estilos: [] }],
    ['com a API anterior', {}],
  ])('%s, o grupo não aparece', async (_, marca) => {
    comMarca({ nome_do_clube: 'Clube do Bairro', ...marca })
    abrir('/perfil')
    await waitFor(() => expect(document.title).toBe('Clube do Bairro'))
    expect(await screen.findByRole('group', { name: 'Tema visual' })).toBeInTheDocument()
    expect(screen.queryByText('Estilos do clube')).not.toBeInTheDocument()
  })
})
