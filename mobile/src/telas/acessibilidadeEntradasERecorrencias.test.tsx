import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { router } from 'expo-router'
import { StyleSheet } from 'react-native'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { imagePickerEstado, limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import { entradaFalsa, rotasDeEntradas, rotasDoDetalheDaEntrada } from '@/test/entradasERecorrenciasFalso'
import { apiFinanceiroFalsa, paginaDeCobrancas, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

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

const ID = '0190f000-0000-7000-8000-000000000701'
const TODAS = [
  'ver_cobrancas',
  'ver_entradas',
  'registrar_entrada',
  'ver_recorrencias',
  'ver_suspensoes',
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
      ...rotasDeEntradas([entradaFalsa({ id: ID })], {
        'GET /api/v1/financeiro/entradas/': () =>
          json(200, { itens: [entradaFalsa({ id: ID })], tem_mais: true }),
      }),
      ...rotasDoDetalheDaEntrada(
        entradaFalsa({ id: ID, acoes: ['validar', 'rejeitar', 'estornar'], comprovante_disponivel: true }),
      ),
      'GET /api/v1/aprovacoes/motivos/': () => json(200, []),
    }),
  )
}

describe('acessibilidade da barra do Financeiro e das entradas (RF-171, RNF-21)', () => {
  it('a barra quebra em 360 dp sem truncar rótulos, com alvos de 48 e papel de aba', async () => {
    await abrirApp(criarApi())
    await screen.findByText(/^Olá/)
    await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
    await screen.findByRole('tab', { name: 'Suspensões' })

    const barra = screen.getByTestId('financeiro-opcoes')
    const estilo = StyleSheet.flatten(barra.props.style)
    expect(estilo.flexWrap).toBe('wrap')
    expect(estilo.width).toBeUndefined()
    for (const aba of within(barra).getAllByRole('tab')) {
      conferirAlvo(aba, 48)
      const rotulo = within(aba).getByText(String(aba.props.accessibilityLabel))
      expect(rotulo.props.numberOfLines).toBeUndefined()
      expect(rotulo.props.allowFontScaling).not.toBe(false)
    }
  })

  it('lista de entradas: item, Nova entrada, Filtros e Carregar mais têm alvo, papel e rótulo', async () => {
    await abrirApp(criarApi())
    await screen.findByText(/^Olá/)
    await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
    await fireEvent.press(await screen.findByRole('tab', { name: 'Entradas' }))
    const item = await screen.findByTestId(`entrada-${ID}`)

    conferirAlvo(item)
    conferirAlvo(screen.getByRole('button', { name: 'Nova entrada' }))
    conferirAlvo(screen.getByTestId('entradas-filtros'))
    conferirAlvo(screen.getByTestId('entradas-carregar-mais'))
  })

  it('detalhe: Voltar, Abrir comprovante e as ações têm alvo, papel e rótulo', async () => {
    await abrirApp(criarApi())
    await screen.findByText(/^Olá/)
    await act(async () => router.push(`/entrada/${ID}`))
    await screen.findByTestId('acoes-da-entrada')

    conferirAlvo(screen.getByRole('button', { name: 'Voltar' }))
    conferirAlvo(screen.getByRole('button', { name: 'Abrir comprovante' }))
    for (const nome of ['Validar entrada', 'Rejeitar entrada', 'Estornar entrada']) {
      conferirAlvo(screen.getByRole('button', { name: nome }))
    }
  })

  it('nova entrada: botões de comprovante e de envio têm alvo e rótulo; campos têm rótulo', async () => {
    imagePickerEstado.resultadoCamera = {
      canceled: false,
      assets: [{ uri: 'file:///tmp/a.jpg', width: 10, height: 10, fileName: 'a.jpg' }],
    }
    await abrirApp(criarApi())
    await screen.findByText(/^Olá/)
    await act(async () => router.push('/entrada/nova'))
    await screen.findByRole('header', { name: 'Nova entrada' })

    const botoes = ['Voltar', 'Tirar foto', 'Escolher da galeria', 'Escolher arquivo', 'Registrar entrada']
    for (const nome of botoes) {
      conferirAlvo(screen.getByRole('button', { name: nome }))
    }
    for (const campo of ['Valor (R$)', 'Data', 'Origem', 'Evidência em texto']) {
      expect(screen.getByLabelText(campo)).toBeOnTheScreen()
    }
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    await screen.findByText('Comprovante escolhido: a.jpg')
    conferirAlvo(screen.getByRole('button', { name: 'Trocar' }))
    conferirAlvo(screen.getByRole('button', { name: 'Remover' }))
  })
})
