import { focusManager } from '@tanstack/react-query'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'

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
  doDia,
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

  it('com cargo e sem financeiro: saldo no destaque, sem "Pedir gasto" nem link de dívida', async () => {
    await abrirApp(apiDoPainel(painelCompleto(), { [ACOES_DE_EVENTOS]: comAcoes('ver_eventos') }))

    const destaque = within(await screen.findByTestId('destaque'))
    expect(destaque.getByText('R$ 360,50')).toBeOnTheScreen()
    expect(destaque.getByLabelText('Menos comprometido: R$ 70,00')).toBeOnTheScreen()
    expect(await screen.findByTestId('atalho-eventos')).toBeOnTheScreen()
    expect(screen.queryByTestId('atalho-pedir-gasto')).toBeNull()
    expect(screen.getByText('6 cobranças de 2 devedores')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: /^Inadimplência/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Prestações de contas/ })).toBeNull()
  })

  it('com financeiro: "Pedir gasto" e os números viram links', async () => {
    await abrirApp(
      apiDoPainel(painelCompleto(), {
        [ACOES_DO_FINANCEIRO]: comAcoes('pedir_gasto', 'ver_cobrancas', 'ver_saidas'),
      }),
    )

    expect(await screen.findByTestId('atalho-pedir-gasto')).toBeOnTheScreen()
    expect(await screen.findByRole('button', { name: /^Inadimplência/ })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: /^Prestações de contas/ })).toBeOnTheScreen()
  })

  it('proporção nula: sem barra, com os dois valores', async () => {
    await abrirApp(apiDoPainel(painelCompleto({ hoje: doDia({ proporcao: null }) })))

    const destaque = within(await screen.findByTestId('destaque'))
    expect(destaque.getByText('R$ 360,50')).toBeOnTheScreen()
    expect(destaque.getByLabelText('Menos comprometido: R$ 70,00')).toBeOnTheScreen()
    expect(screen.queryByTestId('grafico-do-saldo', { includeHiddenElements: true })).toBeNull()
  })

  it('carregando: o esqueleto, sem número, com os atalhos', async () => {
    await abrirApp(apiDoPainel(() => new Promise<Response>(() => {})))

    expect(await screen.findByRole('progressbar', { name: 'Carregando' })).toBeOnTheScreen()
    expect(screen.queryByText(/R\$/)).toBeNull()
    expect(screen.getByTestId('atalho-relatorios')).toBeOnTheScreen()
  })

  it('sem cobrança em aberto: "Você está em dia"', async () => {
    await abrirApp(apiDoPainel(painelBasico({ minhas_cobrancas: semCobranca })))

    expect(await screen.findByText('Você está em dia')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Ver cobranças' }))
    expect(await screen.findByRole('tab', { name: 'Minhas' })).toBeSelected()
  })

  it('só com atrasadas, não diz que está em dia', async () => {
    const atrasada = minhasCobrancas({ proxima: null, em_aberto: { quantidade: 0, total: '0.00' } })
    await abrirApp(apiDoPainel(painelBasico({ minhas_cobrancas: atrasada })))

    expect(await screen.findByText('Cobranças atrasadas')).toBeOnTheScreen()
    expect(screen.getByText('R$ 45,00')).toBeOnTheScreen()
    expect(screen.queryByText('Você está em dia')).toBeNull()
  })
})
