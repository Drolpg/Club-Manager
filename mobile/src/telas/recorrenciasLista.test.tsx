import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { recorrenciaFalsa } from '@/test/entradasERecorrenciasFalso'
import { apiFinanceiroFalsa, PESSOA_BRUNO, PESSOA_CARLA, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const RECORRENCIAS = 'GET /api/v1/financeiro/recorrencias/'
const DA_BRUNO = recorrenciaFalsa({ acoes: ['editar', 'desativar'] })
const DA_CARLA = recorrenciaFalsa({
  id: '0190f100-0000-7000-8000-000000000002',
  devedor: PESSOA_CARLA,
  descricao: 'Anuidade da federação',
  valor: '1200.00',
  periodicidade: 'ANUAL',
  dia_vencimento: 15,
  mes_vencimento: 3,
})
const INATIVA = recorrenciaFalsa({
  id: '0190f100-0000-7000-8000-000000000003',
  descricao: 'Treino semanal',
  periodicidade: 'SEMANAL',
  dia_vencimento: 2,
  ativa: false,
})

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

// Responde como a API: sem "todas", só as ativas; com devedor_id, só as daquela pessoa.
function listaDaApi(): Responder {
  return (pedido) => {
    const parametros = new URL(pedido.url).searchParams
    let itens = [DA_BRUNO, DA_CARLA, INATIVA]
    if (parametros.get('todas') !== 'true') itens = itens.filter((item) => item.ativa)
    const devedor = parametros.get('devedor_id')
    if (devedor) itens = itens.filter((item) => item.devedor.id === devedor)
    return json(200, itens)
  }
}

function criarApi(acoes = ['ver_recorrencias'], extras: Record<string, Responder> = {}) {
  return apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      'GET /api/v1/financeiro/acoes/': () => json(200, { acoes }),
      [RECORRENCIAS]: listaDaApi(),
      ...extras,
    }),
  )
}

async function abrirRecorrencias(falsa: ReturnType<typeof apiFinanceiroFalsa>) {
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
  await fireEvent.press(await screen.findByRole('tab', { name: 'Recorrências' }))
}

const ultimo = (falsa: ReturnType<typeof apiFinanceiroFalsa>) =>
  falsa.pedidos.filter((p) => p.rota === RECORRENCIAS).at(-1)?.parametros

describe('lista de recorrências (RF-050, RF-164)', () => {
  it('mostra os dados de cada recorrência ativa, com mês só na anual', async () => {
    await abrirRecorrencias(criarApi())

    const bruno = await screen.findByTestId(`recorrencia-${DA_BRUNO.id}`)
    expect(within(bruno).getByText('Mensalidade do clube')).toBeOnTheScreen()
    expect(within(bruno).getByText(PESSOA_BRUNO.nome)).toBeOnTheScreen()
    expect(within(bruno).getByText('Mensalidade')).toBeOnTheScreen()
    expect(within(bruno).getByText('R$ 150,50')).toBeOnTheScreen()
    expect(within(bruno).getByText('Mensal')).toBeOnTheScreen()
    expect(within(bruno).getByText('Dia 10')).toBeOnTheScreen()
    expect(within(bruno).queryByText(/^Mês/)).toBeNull()
    expect(within(bruno).getByText('Ativa')).toBeOnTheScreen()

    const carla = screen.getByTestId(`recorrencia-${DA_CARLA.id}`)
    expect(within(carla).getByText('Anual')).toBeOnTheScreen()
    expect(within(carla).getByText('Mês 3')).toBeOnTheScreen()
    expect(screen.queryByTestId(`recorrencia-${INATIVA.id}`)).toBeNull()
  })

  it('na semanal, escreve o dia da semana, e não um número que parece dia do mês', async () => {
    const semanal = recorrenciaFalsa({ periodicidade: 'SEMANAL', dia_vencimento: 5 })
    await abrirRecorrencias(criarApi(undefined, { [RECORRENCIAS]: () => json(200, [semanal]) }))
    const cartao = within(await screen.findByTestId(`recorrencia-${semanal.id}`))
    expect(cartao.getByText('Semanal')).toBeOnTheScreen()
    expect(cartao.getByText('sexta-feira')).toBeOnTheScreen()
    expect(cartao.queryByText(/^Dia /)).toBeNull()
  })

  it('Todas inclui as inativas com o selo Inativa; Ativas volta ao padrão', async () => {
    const falsa = criarApi()
    await abrirRecorrencias(falsa)
    await screen.findByTestId(`recorrencia-${DA_BRUNO.id}`)
    expect(ultimo(falsa)?.get('todas')).toBeNull()

    await fireEvent.press(screen.getByTestId('recorrencias-filtros'))
    await fireEvent.press(screen.getByTestId('recorrencias-situacao-todas'))
    const inativa = await screen.findByTestId(`recorrencia-${INATIVA.id}`)
    expect(within(inativa).getByText('Inativa')).toBeOnTheScreen()
    expect(within(inativa).getByText('Semanal')).toBeOnTheScreen()
    expect(ultimo(falsa)?.get('todas')).toBe('true')
    expect(screen.getByTestId('recorrencias-filtros').props.accessibilityLabel).toBe('Filtros (1)')

    await fireEvent.press(screen.getByTestId('recorrencias-situacao-ativas'))
    await waitFor(() => expect(screen.queryByTestId(`recorrencia-${INATIVA.id}`)).toBeNull())
  })

  it('o filtro Pessoa oferece só as pessoas da lista e consulta com devedor_id', async () => {
    const falsa = criarApi()
    await abrirRecorrencias(falsa)
    await screen.findByTestId(`recorrencia-${DA_BRUNO.id}`)

    await fireEvent.press(screen.getByTestId('recorrencias-filtros'))
    const painel = screen.getByTestId('recorrencias-painel-filtros')
    expect(within(painel).getByRole('radio', { name: PESSOA_BRUNO.nome })).toBeOnTheScreen()
    expect(within(painel).getByRole('radio', { name: PESSOA_CARLA.nome })).toBeOnTheScreen()
    expect(within(painel).getAllByRole('radio', { name: PESSOA_BRUNO.nome })).toHaveLength(1)
    expect(falsa.pedidos.some((p) => p.rota === 'GET /api/v1/financeiro/pessoas/')).toBe(false)

    await fireEvent.press(within(painel).getByRole('radio', { name: PESSOA_CARLA.nome }))
    await waitFor(() => expect(screen.queryByTestId(`recorrencia-${DA_BRUNO.id}`)).toBeNull())
    expect(ultimo(falsa)?.get('devedor_id')).toBe(PESSOA_CARLA.id)
    expect(within(screen.getByTestId('recorrencias-painel-filtros')).getByRole('radio', {
      name: PESSOA_BRUNO.nome,
    })).toBeOnTheScreen()

    await fireEvent.press(screen.getByTestId('recorrencias-limpar-filtros'))
    expect(await screen.findByTestId(`recorrencia-${DA_BRUNO.id}`)).toBeOnTheScreen()
    expect(screen.getByTestId('recorrencias-filtros').props.accessibilityLabel).toBe('Filtros')
  })

  it('mostra só os botões das ações do item, além de Histórico', async () => {
    await abrirRecorrencias(criarApi())

    const bruno = await screen.findByTestId(`recorrencia-${DA_BRUNO.id}`)
    expect(within(bruno).getByRole('button', { name: 'Editar' })).toBeOnTheScreen()
    expect(within(bruno).getByRole('button', { name: 'Desativar' })).toBeOnTheScreen()
    expect(within(bruno).getByRole('button', { name: 'Histórico' })).toBeOnTheScreen()

    const carla = screen.getByTestId(`recorrencia-${DA_CARLA.id}`)
    expect(within(carla).queryByRole('button', { name: 'Editar' })).toBeNull()
    expect(within(carla).queryByRole('button', { name: 'Desativar' })).toBeNull()
    expect(within(carla).getByRole('button', { name: 'Histórico' })).toBeOnTheScreen()
  })

  it('Desativar pede confirmação simples, envia e atualiza a lista; Fechar desiste', async () => {
    const rota = `POST /api/v1/financeiro/recorrencias/${DA_BRUNO.id}/desativar/`
    const falsa = criarApi(['ver_recorrencias'], {
      [rota]: () => json(200, { ...DA_BRUNO, ativa: false, acoes: [] }),
    })
    await abrirRecorrencias(falsa)
    const bruno = await screen.findByTestId(`recorrencia-${DA_BRUNO.id}`)

    await fireEvent.press(within(bruno).getByRole('button', { name: 'Desativar' }))
    expect(
      screen.getByText('A recorrência para de gerar novas cobranças; as já geradas continuam.'),
    ).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }))
    expect(
      screen.queryByText('A recorrência para de gerar novas cobranças; as já geradas continuam.'),
    ).toBeNull()
    expect(falsa.pedidos.some((p) => p.rota === rota)).toBe(false)

    const listas = falsa.pedidos.filter((p) => p.rota === RECORRENCIAS).length
    await fireEvent.press(within(bruno).getByRole('button', { name: 'Desativar' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('Pronto: a recorrência foi atualizada.')).toBeOnTheScreen()
    expect(falsa.pedidos.filter((p) => p.rota === rota)).toHaveLength(1)
    await waitFor(() =>
      expect(falsa.pedidos.filter((p) => p.rota === RECORRENCIAS).length).toBeGreaterThan(listas),
    )
  })

  it('um erro ao desativar aparece no cartão', async () => {
    const rota = `POST /api/v1/financeiro/recorrencias/${DA_BRUNO.id}/desativar/`
    await abrirRecorrencias(criarApi(['ver_recorrencias'], { [rota]: erroDaApi(422, 'JA_ESTA_INATIVO') }))
    const bruno = await screen.findByTestId(`recorrencia-${DA_BRUNO.id}`)

    await fireEvent.press(within(bruno).getByRole('button', { name: 'Desativar' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))
    expect(await within(bruno).findByText('Este item já está inativo.')).toBeOnTheScreen()
  })

  it('Nova recorrência só aparece com criar_recorrencia; lista vazia e puxar para atualizar', async () => {
    const falsa = criarApi(['ver_recorrencias', 'criar_recorrencia'], { [RECORRENCIAS]: () => json(200, []) })
    await abrirRecorrencias(falsa)

    expect(await screen.findByText('Nenhuma recorrência encontrada.')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Nova recorrência' })).toBeOnTheScreen()
    const antes = falsa.pedidos.filter((p) => p.rota === RECORRENCIAS).length
    await act(async () => {
      screen.getByTestId('recorrencias-lista').props.refreshControl.props.onRefresh()
    })
    await waitFor(() =>
      expect(falsa.pedidos.filter((p) => p.rota === RECORRENCIAS).length).toBeGreaterThan(antes),
    )
  })

  it('sem criar_recorrencia não há botão de criar', async () => {
    await abrirRecorrencias(criarApi())
    await screen.findByTestId(`recorrencia-${DA_BRUNO.id}`)
    expect(screen.queryByRole('button', { name: 'Nova recorrência' })).toBeNull()
  })
})
