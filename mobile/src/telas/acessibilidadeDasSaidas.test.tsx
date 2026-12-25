import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { router } from 'expo-router'
import { StyleSheet } from 'react-native'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { imagePickerEstado, limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import { rotasDeEntradas } from '@/test/entradasERecorrenciasFalso'
import { apiFinanceiroFalsa, paginaDeCobrancas, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  complementoFalso,
  detalheDaSaidaFalso,
  devolucaoFalsa,
  envioFalso,
  estornoFalso,
  lancamentoFalso,
  prestacaoFalsa,
  rotasDeSaidas,
  rotasDoDetalheDaSaida,
  SAIDA_ID,
  saidaFalsa,
} from '@/test/saidasELancamentosFalso'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('expo-image-picker', () => jest.requireActual('@/test/comprovantesFalsos').imagePickerFalso)
jest.mock('expo-document-picker', () => jest.requireActual('@/test/comprovantesFalsos').documentPickerFalso)
jest.mock(
  'expo-image-manipulator',
  () => jest.requireActual('@/test/comprovantesFalsos').imageManipulatorFalso,
)
jest.mock(
  'expo-file-system',
  () => jest.requireActual('@/test/comprovantesFalsos').sistemaDeArquivosComEnviosFalso,
)

const MOTIVO = { id: '0190a100-0000-7000-8000-0000000000a7', texto: 'Sem nota fiscal' }

const TODAS = [
  'ver_cobrancas',
  'ver_entradas',
  'ver_recorrencias',
  'ver_suspensoes',
  'ver_saidas',
  'ver_lancamentos',
]

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

type Elemento = { props: { style?: unknown; accessibilityLabel?: unknown; accessibilityRole?: unknown } }

function conferirAlvo(elemento: Elemento, minimo = 44) {
  const plano = StyleSheet.flatten(elemento.props.style as never) ?? {}
  expect(plano.minHeight).toBeGreaterThanOrEqual(minimo)
  expect(plano.minWidth).toBeGreaterThanOrEqual(44)
  expect(String(elemento.props.accessibilityLabel ?? '').length).toBeGreaterThan(0)
  expect(typeof elemento.props.accessibilityRole).toBe('string')
}

function criarApi() {
  return apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: TODAS }),
      'GET /api/v1/financeiro/cobrancas/': paginaDeCobrancas([]),
      ...rotasDeEntradas(),
      ...rotasDeSaidas([], {
        'GET /api/v1/financeiro/saidas/': () =>
          json(200, { itens: [saidaFalsa({ em_atraso: true })], tem_mais: true }),
        'GET /api/v1/financeiro/estornos/': () =>
          json(200, { itens: [estornoFalso()], tem_mais: true }),
        'GET /api/v1/financeiro/lancamentos/': () =>
          json(200, { itens: [lancamentoFalso({ realizado_em: '2026-11-28' })], tem_mais: true }),
      }),
      'GET /api/v1/aprovacoes/motivos/': () => json(200, [MOTIVO]),
      ...rotasDoDetalheDaSaida(
        detalheDaSaidaFalso({
          acoes: [
            'enviar_recurso',
            'prestar_contas',
            'devolver_prestacao',
            'devolver_sobra',
            'liquidar',
            'estornar',
            'pedir_complemento',
          ],
          envios: [envioFalso()],
          prestacoes: [prestacaoFalsa()],
          devolucoes: [devolucaoFalsa()],
          complementos: [complementoFalso()],
        }),
      ),
    }),
  )
}

describe('acessibilidade das saídas (RF-171, RNF-21)', () => {
  it('a barra com sete opções rola em linha única sem truncar, com alvos de 48 e papel de aba', async () => {
    await abrirApp(criarApi())
    await screen.findByText(/^Olá/)
    await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
    await screen.findByRole('tab', { name: 'Lançamentos' })

    const barra = screen.getByTestId('financeiro-opcoes')
    expect(barra.props.horizontal).toBe(true)
    expect(StyleSheet.flatten(barra.props.contentContainerStyle).flexWrap).toBeUndefined()
    const abas = within(barra).getAllByRole('tab')
    expect(abas).toHaveLength(7)
    for (const aba of abas) {
      conferirAlvo(aba, 48)
      const rotulo = within(aba).getByText(String(aba.props.accessibilityLabel))
      expect(rotulo.props.numberOfLines).toBeUndefined()
      expect(rotulo.props.allowFontScaling).not.toBe(false)
    }
  })

  it('lista: item, filas, Filtros e Carregar mais têm alvo, papel e rótulo', async () => {
    await abrirApp(criarApi())
    await screen.findByText(/^Olá/)
    await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
    await fireEvent.press(await screen.findByRole('tab', { name: 'Saídas' }))

    const item = await screen.findByTestId(`saida-${SAIDA_ID}`)
    conferirAlvo(item)
    expect(String(item.props.accessibilityLabel)).toContain('Em atraso')
    // As filas são opções que rolam para o lado: confere altura, papel e rótulo.
    for (const fila of ['todas', 'envio', 'prestacao', 'atrasadas']) {
      const opcao = screen.getByTestId(`saidas-fila-opcao-${fila}`)
      expect(StyleSheet.flatten(opcao.props.style).minHeight).toBeGreaterThanOrEqual(44)
      expect(opcao.props.accessibilityRole).toBe('tab')
      expect(String(opcao.props.accessibilityLabel ?? '').length).toBeGreaterThan(0)
    }
    conferirAlvo(screen.getByTestId('saidas-filtros'))
    conferirAlvo(screen.getByTestId('saidas-carregar-mais'))
  })

  it('detalhe e formulários: Voltar, botões de registro, ações e comprovante têm alvo e rótulo', async () => {
    imagePickerEstado.resultadoCamera = {
      canceled: false,
      assets: [{ uri: 'file:///tmp/a.jpg', width: 10, height: 10, fileName: 'a.jpg' }],
    }
    await abrirApp(criarApi())
    await screen.findByText(/^Olá/)
    await act(async () => router.push(`/saida/${SAIDA_ID}`))
    await screen.findByTestId('acoes-da-saida')

    const botoes = [
      'Voltar',
      'Ver solicitação',
      'Abrir comprovante do envio (ted.pdf)',
      'Abrir comprovante da prestação (nota.pdf)',
      'Abrir devolução',
      'Ver solicitação do complemento',
      'Enviar recurso',
      'Prestar contas',
    ]
    for (const nome of botoes) conferirAlvo(screen.getByRole('button', { name: nome }))

    await fireEvent.press(screen.getByRole('button', { name: 'Enviar recurso' }))
    for (const nome of ['Tirar foto', 'Escolher da galeria', 'Escolher arquivo', 'Confirmar', 'Fechar']) {
      conferirAlvo(screen.getByRole('button', { name: nome }))
    }
    expect(screen.getByLabelText('Valor enviado (R$)')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    await screen.findByText('Comprovante escolhido: a.jpg')
    conferirAlvo(screen.getByRole('button', { name: 'Trocar' }))
    conferirAlvo(screen.getByRole('button', { name: 'Remover' }))

    await fireEvent.press(screen.getByRole('button', { name: 'Prestar contas' }))
    await fireEvent.press(await screen.findByTestId('descarte-confirmar'))
    for (const campo of ['Total gasto (R$)', 'Descrição ou justificativa']) {
      expect(screen.getByLabelText(campo)).toBeOnTheScreen()
    }
  })

  it('devolver, liquidar e estornar: motivos, campos, Confirmar e Fechar têm alvo e rótulo', async () => {
    await abrirApp(criarApi())
    await screen.findByText(/^Olá/)
    await act(async () => router.push(`/saida/${SAIDA_ID}`))
    await screen.findByTestId('acoes-da-saida')
    for (const nome of ['Devolver prestação', 'Devolver sobra', 'Liquidar', 'Estornar']) {
      conferirAlvo(screen.getByRole('button', { name: nome }))
    }

    for (const [acao, campo] of [
      ['Devolver prestação', 'Texto (opcional)'],
      ['Estornar', 'Justificativa'],
    ] as const) {
      await fireEvent.press(screen.getByRole('button', { name: acao }))
      const motivo = await screen.findByRole('radio', { name: MOTIVO.texto })
      expect(StyleSheet.flatten(motivo.props.style).minHeight).toBeGreaterThanOrEqual(44)
      expect(screen.getByLabelText(campo)).toBeOnTheScreen()
      conferirAlvo(screen.getByRole('button', { name: 'Confirmar' }))
      conferirAlvo(screen.getByRole('button', { name: 'Fechar' }))
    }

    await fireEvent.press(screen.getByRole('button', { name: 'Devolver sobra' }))
    for (const campo of ['Valor devolvido (R$)', 'Data (opcional)', 'Evidência em texto']) {
      expect(screen.getByLabelText(campo)).toBeOnTheScreen()
    }
    for (const nome of ['Tirar foto', 'Escolher da galeria', 'Escolher arquivo']) {
      conferirAlvo(screen.getByRole('button', { name: nome }))
    }

    await fireEvent.press(screen.getByRole('button', { name: 'Liquidar' }))
    const justificativa = screen.getByLabelText(/^Justificativa \(obrigatória se o gasto passou/)
    expect(justificativa).toBeOnTheScreen()
  })

  it('estornos registrados: Voltar, alvo, Abrir o registro e Carregar mais têm alvo e rótulo', async () => {
    await abrirApp(criarApi())
    await screen.findByText(/^Olá/)
    await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
    await fireEvent.press(await screen.findByRole('tab', { name: 'Saídas' }))
    conferirAlvo(await screen.findByTestId('saidas-estornos'))
    await fireEvent.press(screen.getByTestId('saidas-estornos'))

    await screen.findByTestId('estorno-0190d000-0000-7000-8000-000000000051')
    expect(screen.getByRole('header', { name: 'Estornos registrados' })).toBeOnTheScreen()
    conferirAlvo(screen.getByRole('button', { name: 'Voltar' }))
    for (const nome of ['Todos', 'Saída', 'Entrada', 'Cobrança']) {
      const opcao = screen.getByRole('radio', { name: nome })
      expect(StyleSheet.flatten(opcao.props.style).minHeight).toBeGreaterThanOrEqual(44)
    }
    conferirAlvo(screen.getByRole('button', { name: 'Abrir o registro' }))
    conferirAlvo(screen.getByTestId('estornos-carregar-mais'))
  })

  it('lançamentos: item, Filtros, opções e Carregar mais têm alvo, papel e rótulo', async () => {
    await abrirApp(criarApi())
    await screen.findByText(/^Olá/)
    await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
    await fireEvent.press(await screen.findByRole('tab', { name: 'Lançamentos' }))

    const item = await screen.findByTestId(`lancamento-SAIDA-${SAIDA_ID}`)
    conferirAlvo(item)
    // O valor formatado usa espaço não separável depois de "R$".
    const rotulo = String(item.props.accessibilityLabel).replace(/\s/g, ' ')
    expect(rotulo).toContain('R$ 300,00')
    expect(rotulo).toContain('Realizado em 28/11/2026')
    conferirAlvo(screen.getByTestId('lancamentos-filtros'))
    conferirAlvo(screen.getByTestId('lancamentos-carregar-mais'))
    await fireEvent.press(screen.getByTestId('lancamentos-filtros'))
    for (const id of ['lancamentos-tipo-ESTORNO', 'lancamentos-estado-ESTORNADO']) {
      const opcao = screen.getByTestId(id)
      expect(StyleSheet.flatten(opcao.props.style).minHeight).toBeGreaterThanOrEqual(44)
      expect(opcao.props.accessibilityRole).toBe('radio')
    }
    expect(screen.getByLabelText('De')).toBeOnTheScreen()
    expect(screen.getByLabelText('Até')).toBeOnTheScreen()
  })
})
