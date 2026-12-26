// A saída e o 401 levam junto o que as bibliotecas de câmera, seletor e redução deixam no cache e a foto que
// o módulo nativo ainda guarda; a abertura do app não toca em nada disso (RNF-17, ADR-025).
import { act, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  arquivosEnvioEstado,
  imagePickerEstado,
  imagePickerFalso,
  limparComprovantesFalsos,
  sistemaDeArquivosComEnviosFalso,
} from '@/test/comprovantesFalsos'
import { rotasDeEntradas } from '@/test/entradasERecorrenciasFalso'
import { FINS_DA_SESSAO, prepararFimDaSessao } from '@/test/fimDaSessao'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('expo-image-picker', () => jest.requireActual('@/test/comprovantesFalsos').imagePickerFalso)
jest.mock(
  'expo-image-manipulator',
  () => jest.requireActual('@/test/comprovantesFalsos').imageManipulatorFalso,
)
jest.mock(
  'expo-file-system',
  () => jest.requireActual('@/test/comprovantesFalsos').sistemaDeArquivosComEnviosFalso,
)

const PASTAS = ['ImagePicker', 'DocumentPicker', 'ImageManipulator']
const PENDENTE = 'file:///cache/ImagePicker/pendente.jpg'
const FOTO = { uri: PENDENTE, width: 800, height: 600, fileName: 'sigilo.jpg' }
const semConsumir = imagePickerFalso.getPendingResultAsync.getMockImplementation()!

// No aparelho, a foto pendente é entregue uma vez só.
async function consumirComoONativo() {
  const pendente = imagePickerEstado.resultadoPendente
  imagePickerEstado.resultadoPendente = null
  return pendente
}

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
  imagePickerFalso.getPendingResultAsync.mockImplementation(consumirComoONativo)
  prepararFimDaSessao()
})

afterEach(() => {
  imagePickerFalso.getPendingResultAsync.mockImplementation(semConsumir)
  jest.restoreAllMocks()
})

function semear() {
  for (const pasta of PASTAS) {
    arquivosEnvioEstado.pastas.add(`file:///cache/${pasta}`)
    arquivosEnvioEstado.gravados.set(`file:///cache/${pasta}/resto.jpg`, new Uint8Array([1]))
  }
  arquivosEnvioEstado.gravados.set(PENDENTE, new Uint8Array([2]))
  imagePickerEstado.resultadoPendente = { canceled: false, assets: [FOTO] }
}

async function dentroDoApp() {
  const api = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: ['ver_entradas', 'registrar_entrada'] }),
      ...rotasDeEntradas([]),
    }),
  )
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  return api
}

describe.each(FINS_DA_SESSAO)('limpeza na $fim', ({ encerrar }) => {
  it('apaga as pastas dos seletores e consome a foto pendente', async () => {
    const api = await dentroDoApp()
    semear()

    await encerrar(api)

    await waitFor(() => expect(imagePickerEstado.resultadoPendente).toBeNull())
    expect([...arquivosEnvioEstado.gravados.keys()]).toEqual([])
    for (const pasta of PASTAS) expect(arquivosEnvioEstado.pastas.has(`file:///cache/${pasta}`)).toBe(false)
  })

  it('termina mesmo quando a limpeza falha, sem registrar nada', async () => {
    const api = await dentroDoApp()
    const espioes = (['log', 'info', 'warn', 'error', 'debug'] as const).map((nivel) =>
      jest.spyOn(console, nivel).mockImplementation(() => undefined),
    )
    semear()
    jest.spyOn(sistemaDeArquivosComEnviosFalso.Directory.prototype, 'delete').mockImplementation(() => {
      throw new Error('sem acesso')
    })
    imagePickerFalso.getPendingResultAsync.mockImplementation(async () => {
      throw new Error('sem resposta')
    })

    await encerrar(api)

    expect(imagePickerFalso.getPendingResultAsync).toHaveBeenCalled()
    expect(screen.getByLabelText('Nome de usuário ou e-mail')).toBeOnTheScreen()
    expect(espioes.flatMap((espiao) => espiao.mock.calls)).toEqual([])
  })

  it('não espera o módulo nativo para terminar', async () => {
    const api = await dentroDoApp()
    imagePickerFalso.getPendingResultAsync.mockImplementation(() => new Promise<never>(() => undefined))

    await encerrar(api)

    expect(imagePickerFalso.getPendingResultAsync).toHaveBeenCalled()
  })
})

describe('abertura com a sessão válida', () => {
  it('preserva a foto pendente até ela ser recuperada', async () => {
    semear()

    await dentroDoApp()

    expect(imagePickerFalso.getPendingResultAsync).not.toHaveBeenCalled()
    expect(arquivosEnvioEstado.gravados.has(PENDENTE)).toBe(true)

    await act(async () => router.push('/entrada/nova' as never))
    expect(await screen.findByText('Comprovante escolhido: sigilo.jpg')).toBeOnTheScreen()
  })
})
