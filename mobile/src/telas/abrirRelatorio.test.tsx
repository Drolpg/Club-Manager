import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'

import { erroDaApi } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { arquivosFalsos, limparArquivos, sistemaDeArquivosFalso } from '@/test/arquivosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  abrirRelatorios,
  apiDosRelatorios,
  idDoPedido,
  paginaDePedidos,
  pedido,
  PEDIDOS,
  rotaDoArquivo,
  TIPOS,
} from '@/test/relatoriosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('expo-file-system', () => jest.requireActual('@/test/arquivosFalsos').sistemaDeArquivosFalso)
jest.mock('expo-crypto', () => ({ randomUUID: () => '0190a0b0-0000-4000-8000-00000000dddd' }))

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparArquivos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const ARQUIVO = rotaDoArquivo(idDoPedido(1))
const NO_CACHE = 'file:///cache/anexos/0190a0b0-0000-4000-8000-00000000dddd.pdf'
const comTipo = (tipo: string) => () =>
  new Response(new Uint8Array([0x25, 0x50, 0x44, 0x46]), { status: 200, headers: { 'Content-Type': tipo } })

async function abrir(extras: Parameters<typeof apiDosRelatorios>[0]) {
  const api = apiDosRelatorios({ [PEDIDOS]: paginaDePedidos([pedido(1)]), ...extras })
  await abrirRelatorios(api)
  await fireEvent.press(await screen.findByRole('button', { name: 'Abrir' }))
  return api
}

const pedidosDe = (api: ReturnType<typeof apiDosRelatorios>, rota: string) =>
  api.pedidos.filter((feito) => feito.rota === rota)

describe('abrir o relatório (RF-168, RNF-17)', () => {
  it('baixa com o token, grava no cache com nome opaco e entrega o PDF ao visualizador', async () => {
    const api = await abrir({ [ARQUIVO]: comTipo('application/pdf') })

    await waitFor(() => expect(arquivosFalsos.visualizados).toEqual([NO_CACHE]))
    expect([...arquivosFalsos.gravados.keys()]).toEqual([NO_CACHE])
    expect(arquivosFalsos.tiposPedidos).toEqual(['application/pdf', 'application/pdf'])
    expect(pedidosDe(api, ARQUIVO).map((feito) => feito.autorizacao)).toEqual(['Bearer cma_guardado'])
  })

  it.each([
    ['CSV', 'text/csv; charset=utf-8', 'text/csv', 'csv'],
    ['ZIP', 'application/zip', 'application/zip', 'zip'],
  ])('um %s vai ao visualizador com o tipo dele', async (_formato, cabecalho, tipo, extensao) => {
    await abrir({ [ARQUIVO]: comTipo(cabecalho) })

    const caminho = NO_CACHE.replace('.pdf', `.${extensao}`)
    await waitFor(() => expect(arquivosFalsos.visualizados).toEqual([caminho]))
    expect(arquivosFalsos.tiposPedidos).toEqual([tipo, tipo])
  })

  it('o botão fica bloqueado durante o download', async () => {
    let responder: (resposta: Response) => void = () => undefined
    const api = await abrir({ [ARQUIVO]: () => new Promise<Response>((feito) => (responder = feito)) })

    await waitFor(() => expect(screen.getByRole('button', { name: 'Abrir' })).toBeDisabled())
    await fireEvent.press(screen.getByRole('button', { name: 'Abrir' }))
    expect(pedidosDe(api, ARQUIVO)).toHaveLength(1)

    await act(async () => responder(comTipo('application/pdf')()))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Abrir' })).not.toBeDisabled())
  })

  it('um tipo que o app não aceita não é gravado', async () => {
    await abrir({ [ARQUIVO]: comTipo('text/html') })

    expect(await screen.findByText('Não foi possível abrir o arquivo.')).toBeOnTheScreen()
    expect(arquivosFalsos.gravados.size).toBe(0)
  })

  it('uma falha na gravação mostra que o arquivo não abriu', async () => {
    jest.spyOn(sistemaDeArquivosFalso.File.prototype, 'write').mockImplementation(async () => {
      throw new Error('sem espaço')
    })
    await abrir({ [ARQUIVO]: comTipo('application/pdf') })

    expect(await screen.findByText('Não foi possível abrir o arquivo.')).toBeOnTheScreen()
    expect(arquivosFalsos.visualizados).toEqual([])
  })

  it('sem visualizador, avisa e o pedido não muda', async () => {
    arquivosFalsos.podeVisualizar = false
    await abrir({ [ARQUIVO]: comTipo('application/pdf') })

    const aviso = 'Nenhum app deste aparelho abre este arquivo.'
    expect(await screen.findByText(aviso)).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Abrir' })).toBeOnTheScreen()
  })

  it('um arquivo indisponível mostra o texto do código e a lista é consultada de novo', async () => {
    let indisponivel = false
    const api = await abrir({
      [PEDIDOS]: (requisicao) => {
        const atual = indisponivel ? pedido(1, { disponivel: false, acoes: [] }) : pedido(1)
        return paginaDePedidos([atual])(requisicao)
      },
      [ARQUIVO]: () => {
        indisponivel = true
        return erroDaApi(409, 'RELATORIO_NAO_DISPONIVEL')()
      },
    })

    const texto = 'O arquivo deste relatório não está disponível. Peça de novo.'
    expect(await screen.findByText(texto)).toBeOnTheScreen()
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Abrir' })).toBeNull())
    expect(screen.getByText(texto)).toBeOnTheScreen()
    expect(pedidosDe(api, PEDIDOS)).toHaveLength(2)
    expect(arquivosFalsos.gravados.size).toBe(0)
  })

  it('quem perdeu a permissão vê a mensagem, e a lista e os tipos são consultados de novo', async () => {
    const api = await abrir({ [ARQUIVO]: erroDaApi(403, 'PERMISSION_DENIED') })

    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(pedidosDe(api, PEDIDOS)).toHaveLength(2))
    await waitFor(() => expect(pedidosDe(api, TIPOS)).toHaveLength(2))
  })
})
