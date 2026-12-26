import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'

import { erroDaApi } from '@/test/apiFalsa'
import {
  abrirDetalhe,
  apiDoDetalhe,
  CONTEUDO_DO_GASTO,
  COTACAO,
  pedidosDe,
  versao,
} from '@/test/aprovacoesFalsas'
import { arquivosFalsos, limparArquivos } from '@/test/arquivosFalsos'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('expo-file-system', () => jest.requireActual('@/test/arquivosFalsos').sistemaDeArquivosFalso)
jest.mock('expo-crypto', () => ({ randomUUID: () => '0190a0b0-0000-4000-8000-00000000aaaa' }))

const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])
const comPdf = () => new Response(PDF, { status: 200, headers: { 'Content-Type': 'application/pdf' } })
const GASTO = versao({ conteudo: CONTEUDO_DO_GASTO, valor: '150.00', resumo: 'Bolas de treino' })

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparArquivos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrirCotacao(falsa: ReturnType<typeof apiDoDetalhe>) {
  await abrirDetalhe(falsa)
  await fireEvent.press(await screen.findByRole('button', { name: 'Abrir cotação (cotacao.pdf)' }))
}

describe('cotação do gasto', () => {
  it('baixa com o token para o cache privado, com nome opaco, e entrega ao visualizador', async () => {
    const falsa = apiDoDetalhe({ versoes: [GASTO] }, { [COTACAO]: comPdf })
    await abrirCotacao(falsa)
    await waitFor(() => expect(arquivosFalsos.visualizados).toHaveLength(1))
    expect(pedidosDe(falsa, COTACAO)[0]?.autorizacao).toBe('Bearer cma_guardado')
    const caminho = arquivosFalsos.visualizados[0]!
    expect(caminho).toBe('file:///cache/anexos/0190a0b0-0000-4000-8000-00000000aaaa.pdf')
    expect(caminho).not.toContain('cotacao')
    expect(caminho).not.toContain(CONTEUDO_DO_GASTO.cotacao_id)
    expect([...arquivosFalsos.gravados.get(caminho)!]).toEqual([...PDF])
    // O tipo da resposta vai explícito ao visualizador: no Android, sem ele o arquivo não é aberto.
    expect(arquivosFalsos.tiposPedidos).toEqual(['application/pdf', 'application/pdf'])
  })

  it('sem visualizador no aparelho, diz que nenhum app abre o arquivo', async () => {
    arquivosFalsos.podeVisualizar = false
    await abrirCotacao(apiDoDetalhe({ versoes: [GASTO] }, { [COTACAO]: comPdf }))
    expect(await screen.findByText('Nenhum app deste aparelho abre este arquivo.')).toBeOnTheScreen()
  })

  it('com a prévia falhando, diz que não foi possível abrir', async () => {
    arquivosFalsos.falharAoVisualizar = true
    await abrirCotacao(apiDoDetalhe({ versoes: [GASTO] }, { [COTACAO]: comPdf }))
    expect(await screen.findByText('Não foi possível abrir o arquivo.')).toBeOnTheScreen()
  })

  it('com um tipo de arquivo que a API não serve, diz que não foi possível abrir', async () => {
    const html = () => new Response('<p>x</p>', { status: 200, headers: { 'Content-Type': 'text/html' } })
    await abrirCotacao(apiDoDetalhe({ versoes: [GASTO] }, { [COTACAO]: html }))
    expect(await screen.findByText('Não foi possível abrir o arquivo.')).toBeOnTheScreen()
    expect(arquivosFalsos.gravados.size).toBe(0)
  })

  it('com erro da API, mostra o texto do código', async () => {
    await abrirCotacao(apiDoDetalhe({ versoes: [GASTO] }, { [COTACAO]: erroDaApi(403, 'PERMISSION_DENIED') }))
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
  })

  it('durante o download, mostra que está abrindo e bloqueia o botão; sem rede, bloqueia', async () => {
    let liberar: () => void = () => undefined
    const demorado = () => new Promise<Response>((resolver) => (liberar = () => resolver(comPdf())))
    const falsa = apiDoDetalhe({ versoes: [GASTO] }, { [COTACAO]: demorado })
    await abrirCotacao(falsa)
    expect(await screen.findByText('Abrindo o arquivo…')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Abrir cotação (cotacao.pdf)' })).toBeDisabled()
    await act(async () => liberar())
    await waitFor(() => expect(arquivosFalsos.visualizados).toHaveLength(1))
    await act(async () => definirRede(false))
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Abrir cotação (cotacao.pdf)' })).toBeDisabled(),
    )
  })
})
