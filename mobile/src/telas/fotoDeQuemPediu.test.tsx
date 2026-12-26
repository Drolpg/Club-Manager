// O Android pode encerrar o app com a câmera aberta. A foto recuperada só vai ao formulário que a pediu: outro
// que abra antes não a recebe nem a gasta (RF-170, RNF-17).
import { act, fireEvent, screen } from '@testing-library/react-native'
import { router, type Href } from 'expo-router'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  arquivosEnvioEstado,
  imagePickerEstado,
  imagePickerFalso,
  limparComprovantesFalsos,
} from '@/test/comprovantesFalsos'
import { rotasDeEntradas } from '@/test/entradasERecorrenciasFalso'
import { FINS_DA_SESSAO, prepararFimDaSessao } from '@/test/fimDaSessao'
import { apiFinanceiroFalsa, detalheDaCobranca, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { rotasDoFormulario } from '@/test/formularioDoGastoFalso'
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

const FOTO = { uri: 'file:///tmp/nota.jpg', width: 1200, height: 900, fileName: 'nota.jpg' }
const COBRANCA_1 = '0190e000-0000-7000-8000-0000000000c1'
const COBRANCA_2 = '0190e000-0000-7000-8000-0000000000c2'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const rotasDaCobranca = (id: string) => ({
  [`GET /api/v1/financeiro/cobrancas/${id}/`]: () =>
    json(200, detalheDaCobranca({ id, acoes: ['registrar_pagamento'] })),
  [`GET /api/v1/financeiro/cobrancas/${id}/historico/`]: () => json(200, []),
})

async function abrir() {
  const api = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      ...rotasDeEntradas([]),
      ...rotasDoFormulario(),
      ...rotasDaCobranca(COBRANCA_1),
      ...rotasDaCobranca(COBRANCA_2),
    }),
  )
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  return api
}

const ir = (caminho: string) => act(async () => router.push(caminho as Href))
const escoar = () => act(async () => void (await jest.advanceTimersByTimeAsync(500)))

// A câmera abre e o sistema encerra o app: a promessa nunca volta, e a foto fica com o módulo nativo, que a
// entrega uma vez só.
async function encerradoComACameraAberta(testID: string) {
  imagePickerFalso.launchCameraAsync.mockImplementationOnce(() => new Promise<never>(() => undefined))
  await fireEvent.press(await screen.findByTestId(testID))
  await escoar()
  await screen.unmount()
  imagePickerEstado.resultadoPendente = { canceled: false, assets: [FOTO] }
  imagePickerFalso.getPendingResultAsync.mockClear()
}

it('outro formulário aberto antes não recebe a foto, e o que pediu a recebe', async () => {
  await abrir()
  await ir('/gasto/novo')
  await encerradoComACameraAberta('gasto-tirar-foto')

  await abrir()
  await ir('/entrada/nova')
  await screen.findByTestId('nova-entrada')
  await escoar()
  expect(screen.queryByText(/nota\.jpg/)).toBeNull()
  expect(imagePickerFalso.getPendingResultAsync).not.toHaveBeenCalled()

  await ir('/gasto/novo')
  expect(await screen.findByText('Cotação escolhida: nota.jpg')).toBeOnTheScreen()
})

it('a mesma tela com outro item também não a recebe', async () => {
  await abrir()
  await ir(`/cobranca/${COBRANCA_1}`)
  await fireEvent.press(await screen.findByTestId('acao-cobranca-registrar_pagamento'))
  await encerradoComACameraAberta('pagamento-tirar-foto')

  await abrir()
  await ir(`/cobranca/${COBRANCA_2}`)
  await screen.findByTestId('acao-cobranca-registrar_pagamento')
  await escoar()
  expect(screen.queryByText(/nota\.jpg/)).toBeNull()

  await ir(`/cobranca/${COBRANCA_1}`)
  expect(await screen.findByText('Comprovante escolhido: nota.jpg')).toBeOnTheScreen()
})

const marcas = () => [...arquivosEnvioEstado.gravados.keys()].filter((uri) => uri.includes('foto-pedida'))

it('a foto que volta normalmente não deixa marca no aparelho', async () => {
  imagePickerEstado.resultadoCamera = { canceled: false, assets: [FOTO] }
  await abrir()
  await ir('/gasto/novo')
  await fireEvent.press(await screen.findByTestId('gasto-tirar-foto'))
  await screen.findByText('Cotação escolhida: nota.jpg')

  expect(marcas()).toEqual([])
})

describe.each(FINS_DA_SESSAO)('fim da sessão por $fim', ({ encerrar }) => {
  beforeEach(prepararFimDaSessao)

  it('apaga também a marca de quem pediu a foto', async () => {
    const api = await abrir()
    await ir('/gasto/novo')
    imagePickerFalso.launchCameraAsync.mockImplementationOnce(() => new Promise<never>(() => undefined))
    await fireEvent.press(await screen.findByTestId('gasto-tirar-foto'))
    await escoar()
    expect(marcas()).toHaveLength(1)

    await encerrar(api)

    expect(marcas()).toEqual([])
  })
})
