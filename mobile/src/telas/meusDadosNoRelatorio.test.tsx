import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert, type AlertButton } from 'react-native'

import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { arquivosFalsos, limparArquivos } from '@/test/arquivosFalsos'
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
jest.mock('expo-file-system', () => jest.requireActual('@/test/arquivosFalsos').sistemaDeArquivosFalso)
jest.mock('expo-crypto', () => ({ randomUUID: () => '0190a0b0-0000-4000-8000-00000000ffff' }))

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
const comZip = () =>
  new Response(new Uint8Array([0x50, 0x4b]), { status: 200, headers: { 'Content-Type': 'application/zip' } })
const MEUS_DADOS = pedido(1, { tipo: 'MEUS_DADOS', tipo_nome: 'Meus dados', formato: 'CSV', parametros: {} })

async function tocarEmAbrir(item = MEUS_DADOS) {
  const pergunta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
  const api = apiDosRelatorios({ [PEDIDOS]: paginaDePedidos([item]), [ARQUIVO]: comZip })
  await abrirRelatorios(api)
  await fireEvent.press(await screen.findByRole('button', { name: 'Abrir' }))
  const downloads = () => api.pedidos.filter((feito) => feito.rota === ARQUIVO).length
  const botoes = () => (pergunta.mock.calls[0]?.[2] ?? []) as AlertButton[]
  return { pergunta, downloads, botoes }
}

describe('abrir "Meus dados" (RF-168, RF-144, RNF-17)', () => {
  it('pergunta antes, avisando da cópia que o outro aplicativo pode guardar', async () => {
    const { pergunta, downloads, botoes } = await tocarEmAbrir()

    expect(pergunta).toHaveBeenCalledTimes(1)
    expect(pergunta.mock.calls[0]?.[0]).toBe('Abrir Meus dados?')
    expect(pergunta.mock.calls[0]?.[1]).toBe(
      'O arquivo tem os seus dados pessoais e as suas cobranças. O aplicativo que abrir o arquivo pode ' +
        'guardar uma cópia, que o Club Manager não apaga.',
    )
    expect(botoes().map((botao) => botao.text)).toEqual(['Cancelar', 'Abrir'])
    expect(downloads()).toBe(0)
  })

  it('"Cancelar" não baixa nada', async () => {
    const { downloads, botoes } = await tocarEmAbrir()

    await act(async () => botoes()[0]?.onPress?.())

    expect(downloads()).toBe(0)
    expect(arquivosFalsos.gravados.size).toBe(0)
  })

  it('"Abrir" baixa e entrega o ZIP ao visualizador', async () => {
    const { downloads, botoes } = await tocarEmAbrir()

    await act(async () => botoes()[1]?.onPress?.())

    await waitFor(() => expect(arquivosFalsos.visualizados).toHaveLength(1))
    expect(downloads()).toBe(1)
    expect(arquivosFalsos.visualizados[0]).toMatch(/^file:\/\/\/cache\/anexos\/[0-9a-f-]+\.zip$/)
  })

  it('sem app para o ZIP, avisa', async () => {
    arquivosFalsos.podeVisualizar = false
    const { botoes } = await tocarEmAbrir()

    await act(async () => botoes()[1]?.onPress?.())

    expect(await screen.findByText('Nenhum app deste aparelho abre este arquivo.')).toBeOnTheScreen()
  })

  it('os outros relatórios não perguntam', async () => {
    const { pergunta, downloads } = await tocarEmAbrir(pedido(1))

    await waitFor(() => expect(downloads()).toBe(1))
    expect(pergunta).not.toHaveBeenCalled()
  })
})
