import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { type Href, router } from 'expo-router'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  apiFinanceiroFalsa,
  PESSOA_BRUNO,
  PESSOA_CARLA,
  registroDoHistorico,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const ID_REC = '0190f100-0000-7000-8000-000000000020'
const HIST_REC = `GET /api/v1/financeiro/recorrencias/${ID_REC}/historico/`
const ID_SUS = '0190f200-0000-7000-8000-000000000020'
const HIST_SUS = `GET /api/v1/financeiro/suspensoes/${ID_SUS}/historico/`

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrirEm(rotas: Record<string, Responder>, caminho: Href) {
  const falsa = apiFinanceiroFalsa(rotasBaseFinanceiro(rotas))
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(caminho))
  return falsa
}

function textosDoHistorico(testID: string): string[] {
  return within(screen.getByTestId(testID))
    .getAllByText(/ — /)
    .map((item) => String(item.props.children))
}

describe('histórico da recorrência (RF-050)', () => {
  it('mostra os códigos reais do mais recente para o mais antigo, com Sistema para ator nulo', async () => {
    await abrirEm(
      {
        [HIST_REC]: () =>
          json(200, [
            registroDoHistorico({
              acao: 'RECORRENCIA_CRIADA',
              ator: PESSOA_BRUNO,
              criado_em: '2026-12-01T10:00:00Z',
            }),
            registroDoHistorico({
              acao: 'RECORRENCIA_ALTERADA',
              ator: PESSOA_CARLA,
              criado_em: '2026-12-03T10:00:00Z',
            }),
            registroDoHistorico({
              acao: 'RECORRENCIA_DESATIVADA',
              ator: null,
              criado_em: '2026-12-05T10:00:00Z',
            }),
          ]),
      },
      `/recorrencia/${ID_REC}/historico`,
    )

    expect(await screen.findByRole('header', { name: 'Histórico da recorrência' })).toBeOnTheScreen()
    await screen.findByText('Recorrência desativada — Sistema')
    expect(textosDoHistorico('historico-da-recorrencia')).toEqual([
      'Recorrência desativada — Sistema',
      'Recorrência alterada — Carla Secretaria',
      'Recorrência criada — Bruno Tesoureiro',
    ])
  })

  it('sem registros mostra o aviso e puxar para atualizar consulta de novo', async () => {
    const falsa = await abrirEm({ [HIST_REC]: () => json(200, []) }, `/recorrencia/${ID_REC}/historico`)

    expect(await screen.findByText('Nenhum registro encontrado.')).toBeOnTheScreen()
    const antes = falsa.pedidos.filter((p) => p.rota === HIST_REC).length
    await act(async () => {
      screen.getByTestId('tela-de-historico').props.refreshControl.props.onRefresh()
    })
    await waitFor(() =>
      expect(falsa.pedidos.filter((p) => p.rota === HIST_REC).length).toBeGreaterThan(antes),
    )
  })

  it('com erro da API mostra só a mensagem', async () => {
    await abrirEm({ [HIST_REC]: erroDaApi(404, 'NOT_FOUND') }, `/recorrencia/${ID_REC}/historico`)
    expect(await screen.findByText('Não encontrado.')).toBeOnTheScreen()
    expect(screen.queryByTestId('historico-da-recorrencia')).toBeNull()
  })
})

describe('histórico da suspensão (RF-064)', () => {
  it('mostra os códigos reais do mais recente para o mais antigo, com Sistema para ator nulo', async () => {
    await abrirEm(
      {
        [HIST_SUS]: () =>
          json(200, [
            registroDoHistorico({
              acao: 'SUSPENSAO_CRIADA',
              ator: PESSOA_BRUNO,
              criado_em: '2026-12-01T10:00:00Z',
            }),
            registroDoHistorico({
              acao: 'SUSPENSAO_ENCERRADA',
              ator: PESSOA_CARLA,
              criado_em: '2026-12-03T10:00:00Z',
            }),
            registroDoHistorico({
              acao: 'SUSPENSAO_ENCERRADA_DESATIVACAO',
              ator: null,
              criado_em: '2026-12-05T10:00:00Z',
            }),
          ]),
      },
      `/suspensao/${ID_SUS}/historico`,
    )

    expect(await screen.findByRole('header', { name: 'Histórico da suspensão' })).toBeOnTheScreen()
    await screen.findByText('Suspensão encerrada por desativação — Sistema')
    expect(textosDoHistorico('historico-da-suspensao')).toEqual([
      'Suspensão encerrada por desativação — Sistema',
      'Suspensão encerrada — Carla Secretaria',
      'Suspensão criada — Bruno Tesoureiro',
    ])
  })

  it('Voltar retorna à tela de onde o histórico foi aberto', async () => {
    await abrirEm({ [HIST_SUS]: () => json(200, []) }, `/suspensao/${ID_SUS}/historico`)
    await screen.findByText('Nenhum registro encontrado.')
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByText(/^Olá/)).toBeOnTheScreen()
  })
})
