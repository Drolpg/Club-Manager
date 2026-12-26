import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { arquivosFalsos, limparArquivos } from '@/test/arquivosFalsos'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  ACOES_DE_COMUNICACAO,
  apiDeDocumentos,
  ARQUIVO_DA_VERSAO_1,
  ARQUIVO_VIGENTE,
  DETALHE_DO_DOCUMENTO,
  detalheDoDocumento,
  documentoDaLista,
  ID_DO_DOCUMENTO,
  LISTA_DE_DOCUMENTOS,
  paginaDeDocumentos,
} from '@/test/documentosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('expo-file-system', () => jest.requireActual('@/test/arquivosFalsos').sistemaDeArquivosFalso)
jest.mock('expo-crypto', () => ({ randomUUID: () => '0190a0b0-0000-4000-8000-00000000bbbb' }))

const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])
const comPdf = () => new Response(PDF, { status: 200, headers: { 'Content-Type': 'application/pdf' } })

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparArquivos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrirDetalhe(extras: Record<string, () => Response | Promise<Response>> = {}) {
  const falsa = apiDeDocumentos(['ver_documentos'], {
    [LISTA_DE_DOCUMENTOS]: paginaDeDocumentos([documentoDaLista()]),
    [DETALHE_DO_DOCUMENTO]: () => json(200, detalheDoDocumento()),
    [ARQUIVO_VIGENTE]: comPdf,
    [ARQUIVO_DA_VERSAO_1]: comPdf,
    ...extras,
  })
  await abrirApp(falsa)
  await fireEvent.press(await screen.findByRole('button', { name: 'Documentos' }))
  await fireEvent.press(await screen.findByTestId(`documento-${ID_DO_DOCUMENTO}`))
  await screen.findByTestId('detalhe-do-documento')
  return falsa
}

describe('abrir uma versão do documento no visualizador (RF-098, RNF-07, ADR-025)', () => {
  it('abre a versão vigente pela rota certa, com o token e no-store', async () => {
    const falsa = await abrirDetalhe()

    await fireEvent.press(screen.getByRole('button', { name: 'Abrir a versão vigente' }))

    await waitFor(() => expect(arquivosFalsos.visualizados).toHaveLength(1))
    const pedidos = falsa.fetch.mock.calls
      .map(([pedido]) => pedido)
      .filter((pedido) => new URL(pedido.url).pathname.endsWith('/arquivo/'))
    expect(pedidos).toHaveLength(1)
    expect(new URL(pedidos[0]!.url).pathname).toBe(ARQUIVO_VIGENTE.replace('GET ', ''))
    expect(pedidos[0]!.headers.get('Authorization')).toBe('Bearer cma_guardado')
    expect(pedidos[0]!.headers.get('Cache-Control')).toBe('no-store')
  })

  it('abre uma versão anterior pela rota dela', async () => {
    const falsa = await abrirDetalhe()

    await fireEvent.press(screen.getByRole('button', { name: 'Abrir a versão 1' }))

    await waitFor(() => expect(arquivosFalsos.visualizados).toHaveLength(1))
    const rotas = falsa.pedidos.map((p) => p.rota)
    expect(rotas).toContain(ARQUIVO_DA_VERSAO_1)
    expect(rotas).not.toContain(ARQUIVO_VIGENTE)
  })

  it('grava só em cache/anexos com nome opaco e com o tipo da resposta', async () => {
    await abrirDetalhe()

    await fireEvent.press(screen.getByRole('button', { name: 'Abrir a versão vigente' }))

    await waitFor(() => expect(arquivosFalsos.visualizados).toHaveLength(1))
    const caminho = arquivosFalsos.visualizados[0]!
    expect(caminho).toBe('file:///cache/anexos/0190a0b0-0000-4000-8000-00000000bbbb.pdf')
    expect(caminho).not.toContain('estatuto')
    expect([...arquivosFalsos.gravados.get(caminho)!]).toEqual([...PDF])
    expect([...arquivosFalsos.gravados.keys()].every((c) => c.startsWith('file:///cache/anexos/'))).toBe(true)
    expect(arquivosFalsos.tiposPedidos).toEqual(['application/pdf', 'application/pdf'])
  })

  it('sem visualizador no aparelho, diz que nenhum app abre o arquivo', async () => {
    arquivosFalsos.podeVisualizar = false
    await abrirDetalhe()

    await fireEvent.press(screen.getByRole('button', { name: 'Abrir a versão vigente' }))

    expect(await screen.findByText('Nenhum app deste aparelho abre este arquivo.')).toBeOnTheScreen()
  })

  it('com a prévia falhando ou um tipo que a API não serve, diz que não foi possível abrir', async () => {
    const html = () => new Response('<p>x</p>', { status: 200, headers: { 'Content-Type': 'text/html' } })
    await abrirDetalhe({ [ARQUIVO_VIGENTE]: html })

    await fireEvent.press(screen.getByRole('button', { name: 'Abrir a versão vigente' }))

    expect(await screen.findByText('Não foi possível abrir o arquivo.')).toBeOnTheScreen()
    expect(arquivosFalsos.gravados.size).toBe(0)
  })

  it('com erro da API, mostra o texto do código e reconsulta as ações gerais', async () => {
    const falsa = await abrirDetalhe({ [ARQUIVO_VIGENTE]: erroDaApi(403, 'PERMISSION_DENIED') })
    const consultas = () => falsa.pedidos.filter((p) => p.rota === ACOES_DE_COMUNICACAO).length
    const antes = consultas()

    await fireEvent.press(screen.getByRole('button', { name: 'Abrir a versão vigente' }))

    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(consultas()).toBeGreaterThan(antes))
  })

  it('durante o download mostra que está abrindo e bloqueia o botão; sem rede, bloqueia', async () => {
    let liberar: () => void = () => undefined
    const demorado = () => new Promise<Response>((resolver) => (liberar = () => resolver(comPdf())))
    await abrirDetalhe({ [ARQUIVO_VIGENTE]: demorado })

    await fireEvent.press(screen.getByRole('button', { name: 'Abrir a versão vigente' }))

    expect(await screen.findByText('Abrindo o arquivo…')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Abrir a versão vigente' })).toBeDisabled()
    await act(async () => liberar())
    await waitFor(() => expect(arquivosFalsos.visualizados).toHaveLength(1))
    await act(async () => definirRede(false))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Abrir a versão 1' })).toBeDisabled())
  })
})
