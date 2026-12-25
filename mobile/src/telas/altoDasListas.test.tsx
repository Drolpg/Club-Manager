// O que fica acima das listas: em Saídas, a busca ativa vem antes do caixa; com a letra grande, o alto rola.
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { router, type Href } from 'expo-router'
import { ScrollView } from 'react-native'

import { json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { ACOES_DE_COMUNICACAO, LISTA_DO_FEED } from '@/test/comunicadosFalsos'
import { LISTA_DE_DOCUMENTOS, paginaDeDocumentos } from '@/test/documentosFalsos'
import { apiDeEventos } from '@/test/eventosFalsos'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { rotasDeSaidas, saidaFalsa } from '@/test/saidasELancamentosFalso'

let mockEscala = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 3, fontScale: mockEscala }),
}))
jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
  mockEscala = 1
})

afterEach(() => {
  jest.restoreAllMocks()
})

describe('Saídas', () => {
  const PECAS = /^(visao-do-caixa|saidas-pedir-gasto|saidas-fila-opcoes|saidas-busca|saidas-filtros)$/
  const ordem = () =>
    within(screen.getByTestId('saidas-lista'))
      .getAllByTestId(PECAS)
      .map((elemento) => elemento.props.testID)

  async function abrir() {
    await abrirApp(
      apiFinanceiroFalsa(
        rotasBaseFinanceiro({
          'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: ['ver_saidas', 'pedir_gasto'] }),
          ...rotasDeSaidas([saidaFalsa()]),
        }),
      ),
    )
    await screen.findByText(/^Olá/)
    await act(async () => router.push('/financeiro?opcao=saidas' as Href))
    await screen.findByTestId('visao-do-caixa')
  }

  it('buscando, o caixa e os botões saem do caminho, e voltam quando a busca é apagada', async () => {
    const rolar = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => undefined)
    await abrir()
    const inteira = [
      'visao-do-caixa',
      'saidas-pedir-gasto',
      'saidas-fila-opcoes',
      'saidas-busca',
      'saidas-filtros',
    ]
    expect(ordem()).toEqual(inteira)

    rolar.mockClear()
    await fireEvent.changeText(screen.getByTestId('saidas-busca'), 'b')
    expect(ordem()).toEqual(['saidas-fila-opcoes', 'saidas-busca', 'saidas-filtros'])
    // O que saiu de cima encurta a lista: sem voltar ao alto, o campo ficaria fora da vista.
    expect(rolar).toHaveBeenCalledWith(expect.objectContaining({ y: 0 }))
    await fireEvent.changeText(screen.getByTestId('saidas-busca'), 'bo')
    expect(screen.getByTestId('saidas-busca').props.value).toBe('bo')

    await fireEvent.press(screen.getByRole('button', { name: 'Limpar busca' }))
    expect(ordem()).toEqual(inteira)
  })

  it('com a letra a 200%, a busca é a primeira coisa da lista', async () => {
    mockEscala = 2
    await abrir()
    expect(ordem()[0]).toBe('saidas-busca')
    await fireEvent.changeText(screen.getByTestId('saidas-busca'), 'bolas')
    expect(ordem()).toEqual(['saidas-busca', 'saidas-fila-opcoes', 'saidas-filtros'])
  })
})

describe.each([
  ['Documentos', '/documentos', ['documentos-lista'], 'Enviar documento'],
  ['Eventos', '/eventos', ['agenda', 'eventos-lista'], 'Propor evento'],
  ['Feed', '/feed', ['feed-lista'], 'Publicar comunicado'],
] as const)('%s', (titulo, rota, listas, botao) => {
  async function abrir() {
    const rotas: Record<string, Responder> = {
      [ACOES_DE_COMUNICACAO]: () =>
        json(200, { acoes: ['ver_documentos', 'enviar_documento', 'ver_feed', 'publicar_comunicado'] }),
      [LISTA_DE_DOCUMENTOS]: paginaDeDocumentos([]),
      [LISTA_DO_FEED]: () => json(200, { fixados: [], itens: [], tem_mais: false }),
    }
    await abrirApp(apiDeEventos(['ver_eventos', 'propor_evento'], rotas))
    await screen.findByText(/^Olá/)
    await act(async () => router.push(rota as Href))
    await screen.findByRole('button', { name: botao })
  }

  it.each([
    [1, false],
    [2, true],
  ])('com a letra a %s, o título e os botões rolam com a lista: %s', async (escala, rola) => {
    mockEscala = escala
    await abrir()
    for (const lista of listas) {
      if (lista === 'eventos-lista') {
        await fireEvent.press(screen.getByRole('tab', { name: 'Todos os eventos' }))
      }
      const dentro = within(await screen.findByTestId(lista))
      expect(dentro.queryByRole('header', { name: titulo }) !== null).toBe(rola)
      expect(dentro.queryByRole('button', { name: botao }) !== null).toBe(rola)
      expect(screen.getAllByRole('header', { name: titulo })).toHaveLength(1)
    }
    // Voltar continua à mão.
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    await waitFor(() => expect(screen).toHavePathname('/'))
  })
})
