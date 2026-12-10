import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { suspensaoFalsa } from '@/test/entradasERecorrenciasFalso'
import { apiFinanceiroFalsa, PESSOA_BRUNO, PESSOA_CARLA, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const SUSPENSOES = 'GET /api/v1/financeiro/suspensoes/'
const DE_BRUNO = suspensaoFalsa({ acoes: ['encerrar'] })
const DE_CARLA = suspensaoFalsa({
  id: '0190f200-0000-7000-8000-000000000002',
  diretor: PESSOA_CARLA,
  inicio: '2026-12-05',
  fim: '2027-01-31',
  justificativa: 'Licença médica.',
})
const ENCERRADA = suspensaoFalsa({
  id: '0190f200-0000-7000-8000-000000000003',
  situacao: 'ENCERRADA',
  justificativa: 'Retorno antecipado.',
  encerrada_em: '2026-12-08T10:00:00Z',
})

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

// Responde como a API: sem "todas", só as vigentes; com diretor_id, só as daquela pessoa.
function listaDaApi(): Responder {
  return (pedido) => {
    const parametros = new URL(pedido.url).searchParams
    let itens = [DE_BRUNO, DE_CARLA, ENCERRADA]
    if (parametros.get('todas') !== 'true') itens = itens.filter((item) => item.situacao === 'VIGENTE')
    const pessoa = parametros.get('diretor_id')
    if (pessoa) itens = itens.filter((item) => item.diretor.id === pessoa)
    return json(200, itens)
  }
}

function criarApi(acoes = ['ver_suspensoes'], extras: Record<string, Responder> = {}) {
  return apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      'GET /api/v1/financeiro/acoes/': () => json(200, { acoes }),
      [SUSPENSOES]: listaDaApi(),
      ...extras,
    }),
  )
}

async function abrirSuspensoes(falsa: ReturnType<typeof apiFinanceiroFalsa>) {
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
  await fireEvent.press(await screen.findByRole('tab', { name: 'Suspensões' }))
}

const ultimo = (falsa: ReturnType<typeof apiFinanceiroFalsa>) =>
  falsa.pedidos.filter((p) => p.rota === SUSPENSOES).at(-1)?.parametros

describe('lista de suspensões (RF-064, RF-164)', () => {
  it('mostra pessoa, período, justificativa e situação das vigentes, sem a palavra diretor', async () => {
    await abrirSuspensoes(criarApi())

    const bruno = await screen.findByTestId(`suspensao-${DE_BRUNO.id}`)
    expect(within(bruno).getByText(PESSOA_BRUNO.nome)).toBeOnTheScreen()
    expect(within(bruno).getByText('A partir de 01/12/2026')).toBeOnTheScreen()
    expect(within(bruno).getByText('Afastamento por viagem.')).toBeOnTheScreen()
    expect(within(bruno).getByText('Vigente')).toBeOnTheScreen()

    const carla = screen.getByTestId(`suspensao-${DE_CARLA.id}`)
    expect(within(carla).getByText('05/12/2026 a 31/01/2027')).toBeOnTheScreen()
    expect(screen.queryByTestId(`suspensao-${ENCERRADA.id}`)).toBeNull()
    expect(screen.queryByText(/diretor/i)).toBeNull()
  })

  it('Todas inclui as encerradas e Vigentes volta ao padrão', async () => {
    const falsa = criarApi()
    await abrirSuspensoes(falsa)
    await screen.findByTestId(`suspensao-${DE_BRUNO.id}`)
    expect(ultimo(falsa)?.get('todas')).toBeNull()

    await fireEvent.press(screen.getByTestId('suspensoes-filtros'))
    expect(screen.getByRole('radio', { name: 'Vigentes' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByTestId('suspensoes-situacao-todas'))
    const encerrada = await screen.findByTestId(`suspensao-${ENCERRADA.id}`)
    expect(within(encerrada).getByText('Encerrada')).toBeOnTheScreen()
    expect(ultimo(falsa)?.get('todas')).toBe('true')

    await fireEvent.press(screen.getByTestId('suspensoes-situacao-ativas'))
    await waitFor(() => expect(screen.queryByTestId(`suspensao-${ENCERRADA.id}`)).toBeNull())
  })

  it('o filtro Pessoa vem da lista e consulta com diretor_id', async () => {
    const falsa = criarApi()
    await abrirSuspensoes(falsa)
    await screen.findByTestId(`suspensao-${DE_BRUNO.id}`)

    await fireEvent.press(screen.getByTestId('suspensoes-filtros'))
    const painel = screen.getByTestId('suspensoes-painel-filtros')
    await fireEvent.press(within(painel).getByRole('radio', { name: PESSOA_CARLA.nome }))
    await waitFor(() => expect(screen.queryByTestId(`suspensao-${DE_BRUNO.id}`)).toBeNull())
    expect(ultimo(falsa)?.get('diretor_id')).toBe(PESSOA_CARLA.id)
    expect(falsa.pedidos.some((p) => p.rota === 'GET /api/v1/financeiro/pessoas/')).toBe(false)
  })

  it('Encerrar só aparece com a ação do item, pede confirmação e atualiza a lista', async () => {
    const rota = `POST /api/v1/financeiro/suspensoes/${DE_BRUNO.id}/encerrar/`
    const falsa = criarApi(['ver_suspensoes'], {
      [rota]: () => json(200, { ...DE_BRUNO, situacao: 'ENCERRADA', acoes: [] }),
    })
    await abrirSuspensoes(falsa)
    const bruno = await screen.findByTestId(`suspensao-${DE_BRUNO.id}`)
    const carla = screen.getByTestId(`suspensao-${DE_CARLA.id}`)
    expect(within(carla).queryByRole('button', { name: 'Encerrar' })).toBeNull()
    expect(within(carla).getByRole('button', { name: 'Histórico' })).toBeOnTheScreen()

    await fireEvent.press(within(bruno).getByRole('button', { name: 'Encerrar' }))
    expect(
      screen.getByText('Esta suspensão será encerrada e não impedirá as próximas cobranças.'),
    ).toBeOnTheScreen()
    const listas = falsa.pedidos.filter((p) => p.rota === SUSPENSOES).length
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('Pronto: a suspensão foi atualizada.')).toBeOnTheScreen()
    expect(falsa.pedidos.filter((p) => p.rota === rota)).toHaveLength(1)
    await waitFor(() =>
      expect(falsa.pedidos.filter((p) => p.rota === SUSPENSOES).length).toBeGreaterThan(listas),
    )
  })

  it('um erro ao encerrar aparece no cartão', async () => {
    const rota = `POST /api/v1/financeiro/suspensoes/${DE_BRUNO.id}/encerrar/`
    await abrirSuspensoes(criarApi(['ver_suspensoes'], { [rota]: erroDaApi(422, 'SUSPENSAO_JA_ENCERRADA') }))
    const bruno = await screen.findByTestId(`suspensao-${DE_BRUNO.id}`)

    await fireEvent.press(within(bruno).getByRole('button', { name: 'Encerrar' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))
    expect(await within(bruno).findByText('Esta suspensão já foi encerrada.')).toBeOnTheScreen()
  })

  it('Nova suspensão só com criar_suspensao; lista vazia e puxar para atualizar', async () => {
    const falsa = criarApi(['ver_suspensoes', 'criar_suspensao'], { [SUSPENSOES]: () => json(200, []) })
    await abrirSuspensoes(falsa)

    expect(await screen.findByText('Nenhuma suspensão encontrada.')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Nova suspensão' })).toBeOnTheScreen()
    const antes = falsa.pedidos.filter((p) => p.rota === SUSPENSOES).length
    await act(async () => {
      screen.getByTestId('suspensoes-lista').props.refreshControl.props.onRefresh()
    })
    await waitFor(() =>
      expect(falsa.pedidos.filter((p) => p.rota === SUSPENSOES).length).toBeGreaterThan(antes),
    )
  })

  it('sem criar_suspensao não há botão de criar', async () => {
    await abrirSuspensoes(criarApi())
    await screen.findByTestId(`suspensao-${DE_BRUNO.id}`)
    expect(screen.queryByRole('button', { name: 'Nova suspensão' })).toBeNull()
  })
})
