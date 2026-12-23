import { focusManager } from '@tanstack/react-query'
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'

import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  ACOES_DE_APROVACOES,
  ACOES_DE_COMUNICACAO,
  ACOES_DE_EVENTOS,
  ACOES_DO_FINANCEIRO,
  apiDoPainel,
  comAcoes,
  ID_DA_PROXIMA_COBRANCA,
  minhasCobrancas,
  painelBasico,
  painelCompleto,
} from '@/test/painelFalso'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  focusManager.setFocused(undefined)
  jest.restoreAllMocks()
})

const atalhos = () =>
  screen.queryAllByTestId(/^atalho-/).map((atalho) => atalho.props.accessibilityLabel as string)

const TUDO = {
  [ACOES_DE_APROVACOES]: comAcoes('ver_solicitacoes'),
  [ACOES_DO_FINANCEIRO]: comAcoes('pedir_gasto'),
  [ACOES_DE_EVENTOS]: comAcoes('ver_eventos'),
  [ACOES_DE_COMUNICACAO]: comAcoes('ver_documentos', 'ver_feed'),
}

const semCobranca = minhasCobrancas({
  proxima: null,
  em_aberto: { quantidade: 0, total: '0.00' },
  atrasadas: { quantidade: 0, total: '0.00' },
})

describe('"Início" por perfil de acesso (RF-103, RNF-16)', () => {
  it('sem cargo e sem ação: destaque da própria cobrança, "Cobranças" e "Relatórios"', async () => {
    await abrirApp(apiDoPainel(painelBasico({ classificacao_pendente: false })))

    expect(await screen.findByText('Sua próxima cobrança · vence 31/12/2026')).toBeOnTheScreen()
    expect(screen.getByText('R$ 30,00')).toBeOnTheScreen()
    expect(screen.getByText('Mensalidade de dezembro')).toBeOnTheScreen()
    expect(atalhos()).toEqual(['Cobranças', 'Relatórios'])
    expect(screen.queryByRole('tab', { name: 'Aprovações' })).toBeNull()

    await fireEvent.press(screen.getByRole('button', { name: 'Abrir cobrança' }))
    expect(screen).toHavePathname(`/cobranca/${ID_DA_PROXIMA_COBRANCA}`)
  })

  it('aguardando classificação: o aviso e nenhum número do clube', async () => {
    await abrirApp(apiDoPainel(painelBasico()))

    expect(await screen.findByText(/aguarda a classificação/)).toBeOnTheScreen()
    expect(screen.queryByText('Saldo livre')).toBeNull()
    expect(atalhos()).toEqual(['Cobranças', 'Relatórios'])
  })

  it('com todas as ações, os quatro primeiros na ordem', async () => {
    await abrirApp(apiDoPainel(painelCompleto(), TUDO))

    await screen.findByTestId('atalho-eventos')
    await screen.findByTestId('atalho-pedir-gasto')
    await screen.findByTestId('atalho-documentos')
    await waitFor(() => expect(atalhos()).toEqual(['Decidir', 'Pedir gasto', 'Eventos', 'Documentos']))
  })

  it('com uma área só, ela e "Relatórios", sem completar com "Cobranças"', async () => {
    await abrirApp(apiDoPainel(painelBasico(), { [ACOES_DE_COMUNICACAO]: comAcoes('ver_feed') }))

    await screen.findByTestId('atalho-feed')
    expect(atalhos()).toEqual(['Feed', 'Relatórios'])
  })

  it('perder uma ação tira o atalho na leitura seguinte', async () => {
    let acoes = ['ver_eventos']
    await abrirApp(
      apiDoPainel(painelBasico(), {
        [ACOES_DE_EVENTOS]: (pedido) => comAcoes(...acoes)(pedido),
      }),
    )
    await screen.findByTestId('atalho-eventos')

    acoes = []
    await act(async () => {
      focusManager.setFocused(false)
      focusManager.setFocused(true)
    })

    await waitFor(() => expect(atalhos()).toEqual(['Cobranças', 'Relatórios']))
  })

  it('sem cobrança em aberto: "Você está em dia"', async () => {
    await abrirApp(apiDoPainel(painelBasico({ minhas_cobrancas: semCobranca })))

    expect(await screen.findByText('Você está em dia')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Ver cobranças' }))
    expect(await screen.findByRole('tab', { name: 'Minhas cobranças' })).toBeSelected()
  })

  it('só com atrasadas, não diz que está em dia', async () => {
    const atrasada = minhasCobrancas({ proxima: null, em_aberto: { quantidade: 0, total: '0.00' } })
    await abrirApp(apiDoPainel(painelBasico({ minhas_cobrancas: atrasada })))

    expect(await screen.findByText('Cobranças atrasadas')).toBeOnTheScreen()
    expect(screen.getByText('R$ 45,00')).toBeOnTheScreen()
    expect(screen.queryByText('Você está em dia')).toBeNull()
  })
})
