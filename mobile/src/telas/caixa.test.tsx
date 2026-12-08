import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { onlineManager } from '@tanstack/react-query'

import {
  apiFalsa,
  erroDaApi,
  json,
  semConteudo,
  sessaoAtual,
  USUARIO_A,
  type Responder,
} from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { caixaFalsa, notificacao, type ItemDaCaixa } from '@/test/caixaFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'
import { limparNotificacoes, sistemaFalso } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const DATA_CURTA = /^\d{2}\/\d{2}\/\d{4}, \d{2}:\d{2}$/

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

function apiComCaixa(itens: ItemDaCaixa[], extras: Record<string, Responder> = {}) {
  const caixa = caixaFalsa(itens)
  // O usuário dos testes não tem cargo nem papel de admin: a caixa é de todo usuário ativo.
  const api = apiFalsa({
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
    'GET /api/v1/acesso/app/sessao/': sessaoAtual({ ...USUARIO_A, admin: false, tem_cargo: false }),
    'DELETE /api/v1/acesso/app/sessao/': semConteudo,
    ...caixa.rotas,
    ...extras,
  })
  return { api, caixa }
}

function abaDasNotificacoes() {
  return screen.getByRole('tab', { name: /^Notificações/ })
}

async function abrirCaixa(api: ReturnType<typeof apiFalsa>) {
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  await fireEvent.press(abaDasNotificacoes())
}

function pedidosDe(api: ReturnType<typeof apiFalsa>, rota: string) {
  return api.pedidos.filter((pedido) => pedido.rota === rota)
}

describe('caixa de notificações', () => {
  it('mostra as do usuário na ordem da API, com título, texto, data e o selo só nas não lidas', async () => {
    const recente = notificacao({ titulo: 'Papel de administrador', texto: 'Seu papel mudou.' })
    const antiga = notificacao({ titulo: 'Convite aceito', lida_em: '2026-11-20T16:00:00Z' })
    const { api } = apiComCaixa([recente, antiga])
    await abrirCaixa(api)
    expect(await screen.findByText('Papel de administrador')).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'Notificações' })).toBeOnTheScreen()
    expect(screen.getByText('Seu papel mudou.')).toBeOnTheScreen()
    const titulos = screen.getAllByTestId(/^caixa-item-/).map((item) => item.props.testID)
    expect(titulos).toEqual([`caixa-item-${recente.id}`, `caixa-item-${antiga.id}`])
    const datas = screen.getAllByTestId(/^caixa-data-/)
    expect(datas.map((data) => data.props.children)).toEqual([
      expect.stringMatching(DATA_CURTA),
      expect.stringMatching(DATA_CURTA),
    ])
    expect(String(datas[0]?.props.children)).toContain('20/11/2026, ')
    expect(within(screen.getByTestId(`caixa-item-${recente.id}`)).getByText('Nova')).toBeOnTheScreen()
    expect(within(screen.getByTestId(`caixa-item-${antiga.id}`)).queryByText('Nova')).toBeNull()
  })

  it('sem notificações, mostra que a caixa está vazia', async () => {
    const { api } = apiComCaixa([])
    await abrirCaixa(api)
    expect(await screen.findByText('Nenhuma notificação.')).toBeOnTheScreen()
  })

  it('"Carregar mais" traz a página seguinte pelo cursor da última recebida e some no fim', async () => {
    const itens = Array.from({ length: 25 }, () => notificacao({ lida_em: '2026-11-20T16:00:00Z' }))
    const { api, caixa } = apiComCaixa(itens)
    await abrirCaixa(api)
    await screen.findByText(itens[0]?.titulo ?? '')
    const lista = () => screen.getByTestId('caixa-lista').props.data.map((item: ItemDaCaixa) => item.id)
    expect(lista()).toEqual(itens.slice(0, 20).map((item) => item.id))
    await fireEvent.press(screen.getByRole('button', { name: 'Carregar mais' }))
    await waitFor(() => expect(lista()).toEqual(itens.map((item) => item.id)))
    expect(caixa.cursores).toEqual([null, itens[19]?.id])
    expect(screen.queryByRole('button', { name: 'Carregar mais' })).toBeNull()
  })

  it('a aba mostra o número de não lidas e o leitor de tela o lê; sem não lidas, nada', async () => {
    const lida = notificacao({ lida_em: '2026-11-20T16:00:00Z' })
    const { api } = apiComCaixa([notificacao(), notificacao(), lida])
    await abrirApp(api)
    expect(await screen.findByRole('tab', { name: 'Notificações, 2 não lidas' })).toBeOnTheScreen()
    expect(within(abaDasNotificacoes()).getByText('2')).toBeOnTheScreen()
  })

  it('acima de 99 não lidas, a aba mostra "99+"', async () => {
    const { api } = apiComCaixa([], {
      'GET /api/v1/notificacoes/resumo/': () => json(200, { nao_lidas: 120, mais_recente_id: null }),
    })
    await abrirApp(api)
    expect(await screen.findByRole('tab', { name: 'Notificações, 120 não lidas' })).toBeOnTheScreen()
    expect(within(abaDasNotificacoes()).getByText('99+')).toBeOnTheScreen()
  })

  it('com zero não lidas, a aba não tem número', async () => {
    const { api } = apiComCaixa([notificacao({ lida_em: '2026-11-20T16:00:00Z' })])
    await abrirApp(api)
    await screen.findByText(/^Olá/)
    await waitFor(() => expect(pedidosDe(api, 'GET /api/v1/notificacoes/resumo/')).toHaveLength(1))
    expect(abaDasNotificacoes()).toHaveAccessibleName('Notificações')
    expect(within(abaDasNotificacoes()).queryByText('0')).toBeNull()
  })

  it('a falha do número fica em silêncio, sem texto e sem nova tentativa', async () => {
    const { api } = apiComCaixa([], { 'GET /api/v1/notificacoes/resumo/': erroDaApi(500, 'ERRO_INTERNO') })
    await abrirApp(api)
    await screen.findByText(/^Olá/)
    await waitFor(() => expect(pedidosDe(api, 'GET /api/v1/notificacoes/resumo/')).toHaveLength(1))
    expect(abaDasNotificacoes()).toHaveAccessibleName('Notificações')
    expect(screen.queryByText('Algo deu errado. Tente de novo.')).toBeNull()
    await fireEvent.press(screen.getByRole('tab', { name: 'Mais' }))
    await screen.findByText('Conta')
    await fireEvent.press(screen.getByRole('tab', { name: 'Início' }))
    expect(pedidosDe(api, 'GET /api/v1/notificacoes/resumo/')).toHaveLength(1)
  })

  it('tocar numa não lida a lê na API e a abre; de volta, o selo e o número diminuem', async () => {
    const item = notificacao({ titulo: 'Papel de administrador', texto: 'Seu papel mudou.' })
    const { api } = apiComCaixa([item, notificacao()])
    await abrirCaixa(api)
    await fireEvent.press(await screen.findByText('Papel de administrador'))
    expect(await screen.findByText('Este item ainda não abre no app.')).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'Notificação' })).toBeOnTheScreen()
    expect(screen.getByText('Seu papel mudou.')).toBeOnTheScreen()
    expect(screen.getByTestId('notificacao-data').props.children).toMatch(DATA_CURTA)
    expect(pedidosDe(api, `POST /api/v1/notificacoes/${item.id}/ler/`)).toHaveLength(1)
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    await waitFor(() =>
      expect(within(screen.getByTestId(`caixa-item-${item.id}`)).queryByText('Nova')).toBeNull(),
    )
    expect(await screen.findByRole('tab', { name: 'Notificações, 1 não lidas' })).toBeOnTheScreen()
  })

  it('"Marcar todas como lidas" chama a API, tira os selos e o número e limpa a bandeja', async () => {
    const itens = [notificacao(), notificacao()]
    const { api } = apiComCaixa(itens)
    await abrirCaixa(api)
    await screen.findByText(itens[0]?.titulo ?? '')
    await fireEvent.press(screen.getByRole('button', { name: 'Marcar todas como lidas' }))
    await waitFor(() => expect(screen.queryByText('Nova')).toBeNull())
    expect(pedidosDe(api, 'POST /api/v1/notificacoes/ler-todas/')).toHaveLength(1)
    await waitFor(() => expect(abaDasNotificacoes()).toHaveAccessibleName('Notificações'))
    expect(sistemaFalso.retirarDaBandeja).toHaveBeenCalledTimes(1)
  })

  it('puxar a lista para baixo a atualiza', async () => {
    const { api } = apiComCaixa([notificacao()])
    await abrirCaixa(api)
    await screen.findByTestId('caixa-lista')
    const antes = pedidosDe(api, 'GET /api/v1/notificacoes/').length
    await act(async () => {
      screen.getByTestId('caixa-lista').props.refreshControl.props.onRefresh()
    })
    await waitFor(() => expect(pedidosDe(api, 'GET /api/v1/notificacoes/').length).toBe(antes + 1))
  })

  it('a falha ao carregar mostra o texto do código e "Tentar de novo", que carrega', async () => {
    let falhar = true
    const caixa = caixaFalsa([notificacao({ titulo: 'Depois da falha' })])
    const { api } = apiComCaixa([], {
      'GET /api/v1/notificacoes/': (pedido) =>
        falhar ? erroDaApi(500, 'NETWORK_ERROR')() : caixa.rotas['GET /api/v1/notificacoes/']!(pedido),
    })
    await abrirCaixa(api)
    expect(
      await screen.findByText('Não foi possível falar com o servidor. Confira a sua conexão.'),
    ).toBeOnTheScreen()
    falhar = false
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('Depois da falha')).toBeOnTheScreen()
  })

  it('a falha ao marcar todas mostra o texto do código e a caixa continua utilizável', async () => {
    const item = notificacao({ titulo: 'Uma notificação' })
    const { api } = apiComCaixa([item], {
      'POST /api/v1/notificacoes/ler-todas/': erroDaApi(400, 'MUITAS_TENTATIVAS'),
    })
    await abrirCaixa(api)
    await screen.findByText('Uma notificação')
    await fireEvent.press(screen.getByRole('button', { name: 'Marcar todas como lidas' }))
    expect(
      await screen.findByText('Muitas tentativas. Espere alguns minutos e tente de novo.'),
    ).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Marcar todas como lidas' })).toBeEnabled()
    expect(within(screen.getByTestId(`caixa-item-${item.id}`)).getByText('Nova')).toBeOnTheScreen()
  })

  it('a falha ao carregar mais mostra o texto do código e mantém o que já carregou', async () => {
    const itens = Array.from({ length: 21 }, () => notificacao())
    const caixa = caixaFalsa(itens)
    const { api } = apiComCaixa(itens, {
      'GET /api/v1/notificacoes/': (pedido) =>
        new URL(pedido.url).searchParams.get('antes')
          ? erroDaApi(400, 'MUITAS_TENTATIVAS')()
          : caixa.rotas['GET /api/v1/notificacoes/']!(pedido),
    })
    await abrirCaixa(api)
    await screen.findByText(itens[0]?.titulo ?? '')
    await fireEvent.press(screen.getByRole('button', { name: 'Carregar mais' }))
    expect(
      await screen.findByText('Muitas tentativas. Espere alguns minutos e tente de novo.'),
    ).toBeOnTheScreen()
    expect(screen.getByText(itens[0]?.titulo ?? '')).toBeOnTheScreen()
  })

  it('sem rede, mostra o que já carregou e bloqueia abrir, marcar todas e carregar mais', async () => {
    const itens = Array.from({ length: 21 }, () => notificacao())
    const { api } = apiComCaixa(itens)
    await abrirCaixa(api)
    await screen.findByText(itens[0]?.titulo ?? '')
    await act(async () => {
      definirRede(false)
      onlineManager.setOnline(false)
    })
    expect(await screen.findByTestId('faixa-sem-conexao')).toBeOnTheScreen()
    expect(screen.getByText(itens[0]?.titulo ?? '')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Marcar todas como lidas' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Carregar mais' })).toBeDisabled()
    expect(screen.getByTestId(`caixa-item-${itens[0]?.id}`)).toBeDisabled()
  })
})
