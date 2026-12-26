import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'
import { Alert } from 'react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  arquivosEnvioEstado,
  imagePickerEstado,
  limparComprovantesFalsos,
} from '@/test/comprovantesFalsos'
import {
  CATEGORIA_PATROCINIO,
  entradaFalsa,
  rotasDeEntradas,
  rotasDoDetalheDaEntrada,
} from '@/test/entradasERecorrenciasFalso'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from '@/test/financeiroFalso'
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

const REGISTRAR = 'POST /api/v1/financeiro/entradas/'
const ID = '0190f000-0000-7000-8000-000000000501'
const COMPROVANTE = `GET /api/v1/financeiro/entradas/${ID}/comprovante/`
const FOTO = { uri: 'file:///tmp/sigilo.jpg', width: 1200, height: 900, fileName: 'sigilo.jpg' }

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
  imagePickerEstado.resultadoCamera = { canceled: false, assets: [FOTO] }
})

afterEach(() => {
  jest.restoreAllMocks()
})

function enviosNoCache(): string[] {
  return [...arquivosEnvioEstado.gravados.keys()].filter((k) => k.startsWith('file:///cache/envios/'))
}

function criarApi(extras: Record<string, Responder> = {}) {
  return apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: ['ver_entradas', 'registrar_entrada'] }),
      ...rotasDeEntradas([]),
      [REGISTRAR]: () => json(201, entradaFalsa()),
      ...extras,
    }),
  )
}

async function abrirComFoto(falsa: ReturnType<typeof apiFinanceiroFalsa>) {
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push('/entrada/nova'))
  await fireEvent.press(await screen.findByRole('radio', { name: CATEGORIA_PATROCINIO.nome }))
  await fireEvent.changeText(screen.getByLabelText('Valor (R$)'), '10,00')
  await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
  await screen.findByText('Comprovante escolhido: sigilo.jpg')
}

describe('segurança e limpeza dos comprovantes de entrada (RNF-17, ADR-025)', () => {
  it('apaga envios/ depois do envio, ao remover e ao sair da tela', async () => {
    const falsa = criarApi()
    await abrirComFoto(falsa)
    expect(enviosNoCache()).toHaveLength(1)

    await fireEvent.press(screen.getByRole('button', { name: 'Remover' }))
    expect(enviosNoCache()).toEqual([])

    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    await screen.findByText('Comprovante escolhido: sigilo.jpg')
    await fireEvent.press(screen.getByRole('button', { name: 'Registrar entrada' }))
    expect(await screen.findByText('Entrada registrada.')).toBeOnTheScreen()
    expect(enviosNoCache()).toEqual([])

    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    await screen.findByText('Comprovante escolhido: sigilo.jpg')
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    await fireEvent.press(await screen.findByTestId('descarte-confirmar'))
    await waitFor(() => expect(enviosNoCache()).toEqual([]))
  })

  it('um 401 no envio apaga envios/ e anexos/ junto com o fim da sessão', async () => {
    arquivosEnvioEstado.pastas.add('file:///cache/anexos')
    arquivosEnvioEstado.gravados.set('file:///cache/anexos/antigo.pdf', new Uint8Array([1]))
    await abrirComFoto(criarApi({ [REGISTRAR]: erroDaApi(401, 'NOT_AUTHENTICATED') }))

    await fireEvent.press(screen.getByRole('button', { name: 'Registrar entrada' }))
    expect(await screen.findByText('Sua sessão terminou. Entre de novo.')).toBeOnTheScreen()
    expect(enviosNoCache()).toEqual([])
    expect(arquivosEnvioEstado.gravados.has('file:///cache/anexos/antigo.pdf')).toBe(false)
  })

  it('o comprovante aberto fica em anexos/ e sai junto com a sessão', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, botoes) => void botoes?.[1]?.onPress?.())
    const falsa = criarApi({
      ...rotasDoDetalheDaEntrada(entradaFalsa({ id: ID, comprovante_disponivel: true })),
      [COMPROVANTE]: () =>
        new Response(new Uint8Array([37, 80]).buffer, { headers: { 'Content-Type': 'application/pdf' } }),
    })
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    await act(async () => router.push(`/entrada/${ID}`))
    await fireEvent.press(await screen.findByRole('button', { name: 'Abrir comprovante' }))
    await waitFor(() => expect(arquivosEnvioEstado.visualizados).toHaveLength(1))
    expect(arquivosEnvioEstado.visualizados[0]).toMatch(/^file:\/\/\/cache\/anexos\//)

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    await fireEvent.press(await screen.findByRole('tab', { name: 'Mais' }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Sair' }))
    await screen.findByLabelText('Nome de usuário ou e-mail')
    expect(arquivosEnvioEstado.pastas.has('file:///cache/anexos')).toBe(false)
    expect(arquivosEnvioEstado.gravados.size).toBe(0)
  })

  it('a abertura seguinte do app limpa restos de envios/ e anexos/', async () => {
    arquivosEnvioEstado.pastas.add('file:///cache/envios')
    arquivosEnvioEstado.gravados.set('file:///cache/envios/resto.jpg', new Uint8Array([9]))
    arquivosEnvioEstado.pastas.add('file:///cache/anexos')
    arquivosEnvioEstado.gravados.set('file:///cache/anexos/resto.pdf', new Uint8Array([9]))

    await abrirApp(criarApi())
    await screen.findByText(/^Olá/)

    expect(arquivosEnvioEstado.gravados.size).toBe(0)
    expect(arquivosEnvioEstado.apagadas).toContain('file:///cache/envios')
    expect(arquivosEnvioEstado.apagadas).toContain('file:///cache/anexos')
  })

  it('envia o token e no-store, mostra marcação como texto e não grava log com dados', async () => {
    const espioes = (['log', 'info', 'warn', 'error', 'debug'] as const).map((nivel) =>
      jest.spyOn(console, nivel).mockImplementation(() => undefined),
    )
    const marcado = '<img src=x onerror=alert(1)>'
    const falsa = criarApi({
      'GET /api/v1/financeiro/entradas/': () =>
        json(200, { itens: [entradaFalsa({ id: ID, origem: marcado })], tem_mais: false }),
    })
    await abrirComFoto(falsa)
    await fireEvent.press(screen.getByRole('button', { name: 'Registrar entrada' }))
    expect(await screen.findByText('Entrada registrada.')).toBeOnTheScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
    await fireEvent.press(await screen.findByRole('tab', { name: 'Entradas' }))
    expect(await screen.findByText(marcado)).toBeOnTheScreen()

    const daEntrada = falsa.fetch.mock.calls
      .map(([pedido]) => pedido)
      .filter((pedido) => new URL(pedido.url).pathname.startsWith('/api/v1/financeiro/entradas/'))
    expect(daEntrada.length).toBeGreaterThan(1)
    for (const pedido of daEntrada) {
      expect(pedido.headers.get('Authorization')).toBe('Bearer cma_guardado')
      expect(pedido.headers.get('Cache-Control')).toBe('no-store')
    }
    const escrito = espioes.flatMap((e) => e.mock.calls.flat().map(String)).join('\n')
    expect(escrito).not.toContain('sigilo.jpg')
    expect(escrito).not.toContain('cma_guardado')
  })
})
