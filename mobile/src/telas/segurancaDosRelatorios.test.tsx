import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'
import { Alert } from 'react-native'

import { erroDaApi, semConteudo } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  arquivosEnvioEstado,
  limparComprovantesFalsos,
  sistemaDeArquivosComEnviosFalso,
} from '@/test/comprovantesFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  abrirRelatorios,
  apiDosRelatorios,
  idDoPedido,
  paginaDePedidos,
  pedido,
  PEDIDOS,
  rotaDoArquivo,
} from '@/test/relatoriosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock(
  'expo-file-system',
  () => jest.requireActual('@/test/comprovantesFalsos').sistemaDeArquivosComEnviosFalso,
)
jest.mock('expo-crypto', () => ({ randomUUID: () => '0190a0b0-0000-4000-8000-00000000eeee' }))

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const { File } = sistemaDeArquivosComEnviosFalso
const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46])
const comPdf = () => new Response(PDF, { status: 200, headers: { 'Content-Type': 'application/pdf' } })
const SAIR = 'DELETE /api/v1/acesso/app/sessao/'

const anexos = () =>
  [...arquivosEnvioEstado.gravados.keys()].filter((caminho) => caminho.startsWith('file:///cache/anexos/'))

function criarApi() {
  return apiDosRelatorios({
    [PEDIDOS]: paginaDePedidos([pedido(1)]),
    [rotaDoArquivo(idDoPedido(1))]: comPdf,
    [SAIR]: semConteudo,
  })
}

async function abrirORelatorio() {
  const api = criarApi()
  await abrirRelatorios(api)
  await fireEvent.press(await screen.findByRole('button', { name: 'Abrir' }))
  return api
}

async function sair() {
  jest.spyOn(Alert, 'alert').mockImplementation((_titulo, _texto, botoes) => botoes?.[1]?.onPress?.())
  await act(async () => router.dismissTo('/mais'))
  await fireEvent.press(await screen.findByTestId('mais-sair'))
  await screen.findByTestId('entrada-botao-entrar')
}

async function receber401(api: ReturnType<typeof criarApi>) {
  api.rotas[PEDIDOS] = erroDaApi(401, 'NOT_AUTHENTICATED')
  await act(async () => screen.getByTestId('relatorios-rolagem').props.refreshControl.props.onRefresh())
  await screen.findByTestId('entrada-botao-entrar')
}

describe('o arquivo do relatório no aparelho (RF-168, RNF-17, ADR-025)', () => {
  it('sair apaga o relatório aberto', async () => {
    await abrirORelatorio()
    await waitFor(() => expect(anexos()).toHaveLength(1))

    await sair()

    expect(anexos()).toEqual([])
  })

  it('um 401 apaga o relatório aberto', async () => {
    const api = await abrirORelatorio()
    await waitFor(() => expect(anexos()).toHaveLength(1))

    await receber401(api)

    expect(anexos()).toEqual([])
  })

  it('a abertura do app apaga o relatório que tenha ficado de antes', async () => {
    arquivosEnvioEstado.pastas.add('file:///cache/anexos')
    arquivosEnvioEstado.gravados.set('file:///cache/anexos/antigo.pdf', PDF)

    await abrirApp(criarApi())
    await screen.findByText(/^Olá/)

    expect(anexos()).toEqual([])
  })

  it.each([
    ['sair', 'gravação'],
    ['401', 'gravação'],
    ['sair', 'consulta ao visualizador'],
  ])('%s durante a %s não abre nem deixa arquivo', async (fim, etapa) => {
    let liberar: () => void = () => undefined
    const espera = new Promise<void>((feito) => (liberar = feito))
    const chamada = jest.fn()
    if (etapa === 'gravação') {
      jest.spyOn(File.prototype, 'write').mockImplementation(async function (
        this: InstanceType<typeof File>,
        bytes: Uint8Array,
      ) {
        chamada()
        await espera
        arquivosEnvioEstado.gravados.set(this.uri, bytes)
      })
    } else {
      jest.spyOn(File, 'canPreview').mockImplementation(async () => {
        chamada()
        await espera
        return true
      })
    }
    const api = await abrirORelatorio()
    await waitFor(() => expect(chamada).toHaveBeenCalled())

    if (fim === 'sair') await sair()
    else await receber401(api)
    await act(async () => liberar())

    expect(arquivosEnvioEstado.visualizados).toEqual([])
    expect(anexos()).toEqual([])
  })
})
