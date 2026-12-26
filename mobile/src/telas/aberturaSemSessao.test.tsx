// Sem sessão na abertura, ninguém vai recuperar o que a conta anterior deixou: as fotos, a foto pendente, os
// avisos da bandeja e o token de push saem (RNF-17, ADR-024, ADR-025).
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi, json, respostaDeLogin, USUARIO_B } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, leiturasQueFalham, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  arquivosEnvioEstado,
  imagePickerEstado,
  imagePickerFalso,
  limparComprovantesFalsos,
} from '@/test/comprovantesFalsos'
import { rotasDeEntradas } from '@/test/entradasERecorrenciasFalso'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes, sistemaFalso } from '@/test/notificacoesFalsas'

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
const FOTO = { uri: PENDENTE, width: 800, height: 600, fileName: 'recibo.jpg' }
const semConsumir = imagePickerFalso.getPendingResultAsync.getMockImplementation()!

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  // No aparelho, a foto pendente é entregue uma vez só.
  imagePickerFalso.getPendingResultAsync.mockImplementation(async () => {
    const pendente = imagePickerEstado.resultadoPendente
    imagePickerEstado.resultadoPendente = null
    return pendente
  })
})

afterEach(() => {
  imagePickerFalso.getPendingResultAsync.mockImplementation(semConsumir)
  jest.restoreAllMocks()
})

/** O que a conta anterior deixou no aparelho. */
function semear() {
  for (const pasta of PASTAS) {
    arquivosEnvioEstado.pastas.add(`file:///cache/${pasta}`)
    arquivosEnvioEstado.gravados.set(`file:///cache/${pasta}/resto.jpg`, new Uint8Array([1]))
  }
  arquivosEnvioEstado.gravados.set(PENDENTE, new Uint8Array([2]))
  imagePickerEstado.resultadoPendente = { canceled: false, assets: [FOTO] }
}

function api() {
  return apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: ['ver_entradas', 'registrar_entrada'] }),
      ...rotasDeEntradas([]),
      'POST /api/v1/acesso/app/sessao/': respostaDeLogin(USUARIO_B, 'cma_de_B'),
    }),
  )
}

const naEntrada = () => screen.findByLabelText('Nome de usuário ou e-mail')

async function entrarEAbrirNovaEntrada() {
  await fireEvent.changeText(screen.getByLabelText('Nome de usuário ou e-mail'), 'bruno')
  await fireEvent.changeText(screen.getByLabelText('Senha'), 'x')
  await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }))
  await screen.findByText(/^Olá/)
  await act(async () => router.push('/entrada/nova' as never))
  await screen.findByTestId('nova-entrada-enviar')
  await act(async () => {
    await jest.advanceTimersByTimeAsync(50)
  })
}

const SEM_SESSAO = [
  {
    caso: 'o token não é lido',
    preparar: () => {
      guardado.set('cm.token', 'cma_de_A')
      leiturasQueFalham.add('cm.token')
    },
  },
  {
    caso: 'a API responde 401',
    preparar: (falsa: ReturnType<typeof api>) => {
      guardado.set('cm.token', 'cma_de_A')
      falsa.rotas['GET /api/v1/acesso/app/sessao/'] = erroDaApi(401, 'NOT_AUTHENTICATED')
    },
  },
]

describe.each(SEM_SESSAO)('abertura em que $caso', ({ preparar }) => {
  it('limpa as fotos, a bandeja e o token de push, e a conta seguinte não recebe a foto', async () => {
    semear()
    const falsa = api()
    preparar(falsa)

    await abrirApp(falsa)
    await naEntrada()

    expect([...arquivosEnvioEstado.gravados.keys()]).toEqual([])
    expect(imagePickerEstado.resultadoPendente).toBeNull()
    await waitFor(() => expect(sistemaFalso.retirarDaBandeja).toHaveBeenCalledTimes(1))
    expect(sistemaFalso.esquecerToken).toHaveBeenCalledTimes(1)

    await entrarEAbrirNovaEntrada()
    expect(screen.queryByText('Comprovante escolhido: recibo.jpg')).toBeNull()
  })
})

describe('abertura sem nada guardado (primeira instalação ou quem já saiu)', () => {
  const espiarConsole = () =>
    (['log', 'info', 'warn', 'error', 'debug'] as const).map((nivel) => jest.spyOn(console, nivel))

  it('mostra a entrada sem aviso, sem pedir permissão e sem escrever no console', async () => {
    const console_ = espiarConsole()

    await abrirApp(api())
    await naEntrada()

    expect(screen.queryByRole('alert')).toBeNull()
    expect(sistemaFalso.pedirPermissao).not.toHaveBeenCalled()
    for (const espiao of console_) expect(espiao).not.toHaveBeenCalled()
  })

  it('uma falha na limpeza não impede a entrada nem vai para o console', async () => {
    const console_ = espiarConsole()
    imagePickerFalso.getPendingResultAsync.mockRejectedValue(new Error('sem módulo'))
    sistemaFalso.retirarDaBandeja.mockRejectedValueOnce(new Error('sem bandeja'))

    await abrirApp(api())
    await naEntrada()

    expect(screen.queryByRole('alert')).toBeNull()
    for (const espiao of console_) expect(espiao).not.toHaveBeenCalled()
  })

  it('a entrada não espera a limpeza', async () => {
    const nunca = () => new Promise<never>(() => undefined)
    imagePickerFalso.getPendingResultAsync.mockImplementation(nunca)
    sistemaFalso.retirarDaBandeja.mockImplementationOnce(nunca)
    sistemaFalso.esquecerToken.mockImplementationOnce(nunca)

    await abrirApp(api())

    expect(await naEntrada()).toBeOnTheScreen()
  })
})
