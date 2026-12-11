import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

import { destinoDoItem } from '@/notificacoes/destino'
import { erroDaApi } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { caixaFalsa, notificacao } from '@/test/caixaFalsa'
import { entradaFalsa, rotasDoDetalheDaEntrada } from '@/test/entradasERecorrenciasFalso'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes, tocarNoAviso } from '@/test/notificacoesFalsas'
import { detalheDaSaidaFalso, rotasDoDetalheDaSaida, SAIDA_ID } from '@/test/saidasELancamentosFalso'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const AVISO_SAIDA = notificacao({ titulo: 'Recurso enviado', item_tipo: 'saida', item_id: SAIDA_ID })
const ID_DEVOLUCAO = '0190f000-0000-7000-8000-000000000401'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

function criarApi(extras = {}) {
  return apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      ...caixaFalsa([AVISO_SAIDA]).rotas,
      ...rotasDoDetalheDaSaida(detalheDaSaidaFalso()),
      ...extras,
    }),
  )
}

describe('destino da saída (RF-160)', () => {
  it('na caixa, tocar na notificação marca como lida, abre a saída e Voltar retorna à caixa', async () => {
    const falsa = criarApi()
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    await fireEvent.press(screen.getByRole('tab', { name: /^Notificações/ }))
    await fireEvent.press(await screen.findByText('Recurso enviado'))

    expect(await screen.findByRole('header', { name: 'Fretamento do ônibus' })).toBeOnTheScreen()
    const leitura = `POST /api/v1/notificacoes/${AVISO_SAIDA.id}/ler/`
    expect(falsa.pedidos.some((p) => p.rota === leitura)).toBe(true)

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('button', { name: 'Marcar todas como lidas' })).toBeOnTheScreen()
  })

  it('o toque no push de saída abre o detalhe e Voltar retorna à caixa', async () => {
    await abrirApp(criarApi())
    await screen.findByText(/^Olá/)
    await act(async () => tocarNoAviso(AVISO_SAIDA.id))

    expect(await screen.findByRole('header', { name: 'Fretamento do ônibus' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('button', { name: 'Marcar todas como lidas' })).toBeOnTheScreen()
  })

  it('a recusa da API mostra só o texto do código', async () => {
    const recusa = { [`GET /api/v1/financeiro/saidas/${SAIDA_ID}/`]: erroDaApi(403, 'PERMISSION_DENIED') }
    await abrirApp(criarApi(recusa))
    await screen.findByText(/^Olá/)
    await act(async () => tocarNoAviso(AVISO_SAIDA.id))

    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    expect(screen.queryByTestId('detalhe-da-saida')).toBeNull()
  })

  it('leva saida ao detalhe pelo ponto único de destino', () => {
    expect(destinoDoItem('saida', SAIDA_ID)).toEqual({ pathname: '/saida/[id]', params: { id: SAIDA_ID } })
  })

  it('na devolução, Abrir a saída leva à saída de origem e o texto continua sem toque', async () => {
    const falsa = criarApi(
      rotasDoDetalheDaEntrada(entradaFalsa({ id: ID_DEVOLUCAO, tipo: 'DEVOLUCAO', saida_id: SAIDA_ID })),
    )
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    await act(async () => router.push(`/entrada/${ID_DEVOLUCAO}`))

    const aviso = await screen.findByText('Devolução vinculada a uma saída')
    expect(aviso.props.onPress).toBeUndefined()
    await fireEvent.press(screen.getByRole('button', { name: 'Abrir a saída' }))
    await waitFor(() =>
      expect(falsa.pedidos.some((p) => p.rota === `GET /api/v1/financeiro/saidas/${SAIDA_ID}/`)).toBe(true),
    )
    expect(await screen.findByRole('header', { name: 'Fretamento do ônibus' })).toBeOnTheScreen()
  })
})
