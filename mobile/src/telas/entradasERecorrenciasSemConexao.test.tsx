import { act, fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'

import { json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { imagePickerEstado, limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import {
  CATEGORIA_PATROCINIO,
  entradaFalsa,
  recorrenciaFalsa,
  rotasDeEntradas,
  rotasDoDetalheDaEntrada,
  suspensaoFalsa,
} from '@/test/entradasERecorrenciasFalso'
import {
  apiFinanceiroFalsa,
  CHAVE_PIX_PADRAO,
  PESSOA_BRUNO,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'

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

const FAIXA = 'Sem conexão. Você vê o que já foi carregado; as ações voltam com a conexão.'
const ID = '0190f000-0000-7000-8000-000000000601'
const REGISTRAR = 'POST /api/v1/financeiro/entradas/'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

function criarApi(extras: Record<string, Responder> = {}) {
  return apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: ['ver_entradas', 'registrar_entrada'] }),
      ...rotasDeEntradas([entradaFalsa({ id: ID })], {
        'GET /api/v1/financeiro/entradas/': () =>
          json(200, { itens: [entradaFalsa({ id: ID })], tem_mais: true }),
      }),
      [REGISTRAR]: () => json(201, entradaFalsa()),
      ...extras,
    }),
  )
}

const desabilitado = (nome: string) =>
  screen.getByRole('button', { name: nome }).props.accessibilityState?.disabled

describe('entradas sem conexão (RF-171)', () => {
  it('a lista carregada continua, com Nova entrada e Carregar mais bloqueados', async () => {
    await abrirApp(criarApi())
    await screen.findByText(/^Olá/)
    await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
    await fireEvent.press(await screen.findByRole('tab', { name: 'Entradas' }))
    await screen.findByTestId(`entrada-${ID}`)

    await act(async () => definirRede(false))
    expect(await screen.findByText(FAIXA)).toBeOnTheScreen()
    expect(screen.getByTestId(`entrada-${ID}`)).toBeOnTheScreen()
    expect(desabilitado('Nova entrada')).toBe(true)
    expect(desabilitado('Carregar mais')).toBe(true)

    await act(async () => definirRede(true))
    expect(desabilitado('Nova entrada')).toBe(false)
  })

  it('no detalhe, as ações e o comprovante ficam bloqueados sem rede', async () => {
    await abrirApp(
      criarApi(
        rotasDoDetalheDaEntrada(entradaFalsa({ id: ID, acoes: ['validar'], comprovante_disponivel: true })),
      ),
    )
    await screen.findByText(/^Olá/)
    await act(async () => router.push(`/entrada/${ID}`))
    await screen.findByTestId('acoes-da-entrada')

    await act(async () => definirRede(false))
    expect(await screen.findByText(FAIXA)).toBeOnTheScreen()
    expect(desabilitado('Validar entrada')).toBe(true)
    expect(desabilitado('Abrir comprovante')).toBe(true)
  })

  it('na nova entrada, o digitado e o comprovante ficam até a rede voltar, sem envio guardado', async () => {
    imagePickerEstado.resultadoCamera = {
      canceled: false,
      assets: [{ uri: 'file:///tmp/offline.jpg', width: 800, height: 600, fileName: 'offline.jpg' }],
    }
    const falsa = criarApi()
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    await act(async () => router.push('/entrada/nova'))
    await fireEvent.press(await screen.findByRole('radio', { name: CATEGORIA_PATROCINIO.nome }))
    await fireEvent.changeText(screen.getByLabelText('Origem'), 'Bazar beneficente')

    await act(async () => definirRede(false))
    expect(await screen.findByText(FAIXA)).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    expect(await screen.findByText('Comprovante escolhido: offline.jpg')).toBeOnTheScreen()
    expect(desabilitado('Registrar entrada')).toBe(true)
    expect(screen.getByLabelText('Origem').props.value).toBe('Bazar beneficente')
    expect(falsa.pedidos.some((p) => p.rota === REGISTRAR)).toBe(false)

    await act(async () => definirRede(true))
    expect(screen.getByText('Comprovante escolhido: offline.jpg')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Registrar entrada' }))
    expect(await screen.findByText('Entrada registrada.')).toBeOnTheScreen()
  })
})

describe('recorrências e suspensões sem conexão (RF-171)', () => {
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
        'GET /api/v1/financeiro/categorias/': () => json(200, [CATEGORIA_PATROCINIO]),
        'GET /api/v1/financeiro/chaves-pix/': () => json(200, [CHAVE_PIX_PADRAO]),
      }),
    )
  }

  async function abrirArea(rotulo: string) {
    await abrirApp(criarApiDeGestao())
    await screen.findByText(/^Olá/)
    await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
    await fireEvent.press(await screen.findByRole('tab', { name: rotulo }))
  }

  it('nas recorrências, o carregado continua e criar, editar e desativar ficam bloqueados', async () => {
    await abrirArea('Recorrências')
    await screen.findByTestId(`recorrencia-${RECORRENCIA.id}`)
    await fireEvent.press(screen.getByRole('button', { name: 'Desativar' }))

    await act(async () => definirRede(false))
    expect(await screen.findByText(FAIXA)).toBeOnTheScreen()
    expect(screen.getByTestId(`recorrencia-${RECORRENCIA.id}`)).toBeOnTheScreen()
    expect(desabilitado('Nova recorrência')).toBe(true)
    expect(desabilitado('Editar')).toBe(true)
    expect(desabilitado('Confirmar')).toBe(true)
    expect(desabilitado('Histórico')).toBe(false)

    await act(async () => definirRede(true))
    expect(desabilitado('Confirmar')).toBe(false)
  })

  it('nas suspensões, o carregado continua e criar e encerrar ficam bloqueados', async () => {
    await abrirArea('Suspensões')
    await screen.findByTestId(`suspensao-${SUSPENSAO.id}`)

    await act(async () => definirRede(false))
    expect(await screen.findByText(FAIXA)).toBeOnTheScreen()
    expect(screen.getByTestId(`suspensao-${SUSPENSAO.id}`)).toBeOnTheScreen()
    expect(desabilitado('Nova suspensão')).toBe(true)
    expect(desabilitado('Encerrar')).toBe(true)
  })

  it('nos formulários, o digitado fica e o envio só volta com a rede', async () => {
    await abrirApp(criarApiDeGestao())
    await screen.findByText(/^Olá/)
    await act(async () => router.push('/recorrencia/nova'))
    await fireEvent.press(await screen.findByRole('radio', { name: PESSOA_BRUNO.nome }))
    await fireEvent.press(await screen.findByRole('radio', { name: CATEGORIA_PATROCINIO.nome }))
    await fireEvent.changeText(screen.getByLabelText('Descrição'), 'Mensalidade preservada')

    await act(async () => definirRede(false))
    expect(await screen.findByText(FAIXA)).toBeOnTheScreen()
    expect(desabilitado('Criar recorrência')).toBe(true)
    expect(screen.getByLabelText('Descrição').props.value).toBe('Mensalidade preservada')
    await act(async () => definirRede(true))
    expect(desabilitado('Criar recorrência')).toBe(false)

    await act(async () => router.push('/suspensao/nova'))
    await fireEvent.press(await screen.findByRole('radio', { name: PESSOA_BRUNO.nome }))
    await fireEvent.changeText(screen.getByLabelText('Justificativa'), 'Justificativa preservada')
    await act(async () => definirRede(false))
    expect(desabilitado('Suspender')).toBe(true)
    expect(screen.getByLabelText('Justificativa').props.value).toBe('Justificativa preservada')
  })
})
