import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { router } from 'expo-router'
import { StyleSheet } from 'react-native'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { imagePickerEstado, limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import {
  entradaFalsa,
  recorrenciaFalsa,
  rotasDeEntradas,
  rotasDoDetalheDaEntrada,
  suspensaoFalsa,
} from '@/test/entradasERecorrenciasFalso'
import {
  apiFinanceiroFalsa,
  CHAVE_PIX_PADRAO,
  paginaDeCobrancas,
  PESSOA_BRUNO,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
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
  it('a barra rola em linha única sem truncar rótulos, com alvos de 48 e papel de aba', async () => {
    await abrirApp(criarApi())
    await screen.findByText(/^Olá/)
    await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
    await screen.findByRole('tab', { name: 'Suspensões' })

    const barra = screen.getByTestId('financeiro-opcoes')
    expect(barra.props.horizontal).toBe(true)
    const estilo = StyleSheet.flatten(barra.props.contentContainerStyle)
    expect(estilo.flexWrap).toBeUndefined()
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

describe('acessibilidade de recorrências e suspensões (RF-171, RNF-21)', () => {
  const RECORRENCIA = recorrenciaFalsa({ acoes: ['editar', 'desativar'] })
  const SUSPENSAO = suspensaoFalsa({ acoes: ['encerrar'] })

  function criarApiDeGestao() {
    return apiFinanceiroFalsa(
      rotasBaseFinanceiro({
        'GET /api/v1/financeiro/acoes/': () =>
          json(200, {
            acoes: ['ver_recorrencias', 'criar_recorrencia', 'ver_suspensoes', 'criar_suspensao'],
          }),
        'GET /api/v1/financeiro/recorrencias/': () => json(200, [RECORRENCIA]),
        'GET /api/v1/financeiro/suspensoes/': () => json(200, [SUSPENSAO]),
        'GET /api/v1/financeiro/pessoas/': () => json(200, [PESSOA_BRUNO]),
        'GET /api/v1/financeiro/categorias/': () => json(200, []),
        'GET /api/v1/financeiro/chaves-pix/': () => json(200, [CHAVE_PIX_PADRAO]),
        [`GET /api/v1/financeiro/recorrencias/${RECORRENCIA.id}/historico/`]: () => json(200, []),
      }),
    )
  }

  function conferirEscolha(elemento: Elemento) {
    const plano = StyleSheet.flatten(elemento.props.style as never) ?? {}
    expect(plano.minHeight).toBeGreaterThanOrEqual(44)
    expect(String(elemento.props.accessibilityLabel ?? '').length).toBeGreaterThan(0)
    expect(elemento.props.accessibilityRole).toBe('radio')
  }

  async function abrirArea(rotulo: string) {
    await abrirApp(criarApiDeGestao())
    await screen.findByText(/^Olá/)
    await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
    await fireEvent.press(await screen.findByRole('tab', { name: rotulo }))
  }

  it('recorrências: criar, filtros, botões do cartão, confirmação e opções de filtro', async () => {
    await abrirArea('Recorrências')
    const cartao = await screen.findByTestId(`recorrencia-${RECORRENCIA.id}`)

    conferirAlvo(screen.getByRole('button', { name: 'Nova recorrência' }))
    conferirAlvo(screen.getByTestId('recorrencias-filtros'))
    for (const nome of ['Editar', 'Desativar', 'Histórico']) {
      conferirAlvo(within(cartao).getByRole('button', { name: nome }))
    }
    await fireEvent.press(within(cartao).getByRole('button', { name: 'Desativar' }))
    conferirAlvo(screen.getByRole('button', { name: 'Confirmar' }))
    conferirAlvo(screen.getByRole('button', { name: 'Fechar' }))

    await fireEvent.press(screen.getByTestId('recorrencias-filtros'))
    for (const radio of within(screen.getByTestId('recorrencias-painel-filtros')).getAllByRole('radio')) {
      conferirEscolha(radio)
    }
  })

  it('suspensões: criar, Encerrar e Histórico; nenhuma palavra diretor na tela', async () => {
    await abrirArea('Suspensões')
    const cartao = await screen.findByTestId(`suspensao-${SUSPENSAO.id}`)

    conferirAlvo(screen.getByRole('button', { name: 'Nova suspensão' }))
    conferirAlvo(within(cartao).getByRole('button', { name: 'Encerrar' }))
    conferirAlvo(within(cartao).getByRole('button', { name: 'Histórico' }))
    expect(screen.queryByText(/diretor/i)).toBeNull()
  })

  it('formulários e histórico: Voltar, envio, escolhas e campos com rótulo', async () => {
    await abrirApp(criarApiDeGestao())
    await screen.findByText(/^Olá/)
    await act(async () => router.push('/recorrencia/nova'))
    await screen.findByRole('header', { name: 'Nova recorrência' })
    conferirAlvo(screen.getByRole('button', { name: 'Voltar' }))
    conferirAlvo(screen.getByRole('button', { name: 'Criar recorrência' }))
    conferirEscolha(await screen.findByRole('radio', { name: PESSOA_BRUNO.nome }))
    conferirEscolha(screen.getByRole('radio', { name: 'Anual' }))
    for (const campo of ['Descrição', 'Valor (R$)', 'Dia do vencimento', 'Antecedência (dias)']) {
      expect(screen.getByLabelText(campo)).toBeOnTheScreen()
    }

    await act(async () => router.push('/suspensao/nova'))
    await screen.findByRole('header', { name: 'Nova suspensão' })
    conferirAlvo(screen.getByRole('button', { name: 'Suspender' }))
    expect(screen.getByTestId('suspensao-inicio').props.accessibilityLabel).toBe('Início')
    for (const campo of ['Fim (opcional)', 'Justificativa']) {
      expect(screen.getByLabelText(campo)).toBeOnTheScreen()
    }

    await act(async () => router.push(`/recorrencia/${RECORRENCIA.id}/historico`))
    await screen.findByRole('header', { name: 'Histórico da recorrência' })
    conferirAlvo(screen.getByRole('button', { name: 'Voltar' }))
  })
})
