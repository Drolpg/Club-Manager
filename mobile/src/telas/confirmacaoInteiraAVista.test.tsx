// A confirmação que abre na própria tela pode nascer atrás da barra de abas: a tela rola até ela caber, e o
// leitor de tela vai para o texto dela.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { type Href, router } from 'expo-router'
import { AccessibilityInfo, ScrollView, View } from 'react-native'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { recorrenciaFalsa, suspensaoFalsa } from '@/test/entradasERecorrenciasFalso'
import {
  apiFinanceiroFalsa,
  CATEGORIA_MENSALIDADE,
  PESSOA_BRUNO,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const F = '/api/v1/financeiro'
type Medida = (x: number, y: number, largura: number, altura: number) => void
const naJanela = (y: number, altura: number) => ({ measureInWindow: (ok: Medida) => ok(0, y, 360, altura) })

let rolar: jest.SpyInstance
let focar: jest.SpyInstance

// A área que rola vai de 100 a 700 e já andou 300; a confirmação está onde cada caso diz.
function medir(y: number, altura: number) {
  const metodos = ScrollView.prototype as unknown as Record<string, () => unknown>
  rolar = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => undefined)
  jest.spyOn(metodos, 'getNativeScrollRef').mockReturnValue(naJanela(100, 600))
  jest.spyOn(metodos, 'getInnerViewRef').mockReturnValue(naJanela(-200, 1200))
  jest.spyOn(metodos, 'getScrollResponder').mockImplementation(function (this: unknown) {
    return this
  })
  const vistas = View.prototype as unknown as { measureInWindow: (ok: Medida) => void }
  jest.spyOn(vistas, 'measureInWindow').mockImplementation((ok) => ok(0, y, 360, altura))
}

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
  focar = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockClear()
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrirEm(destino: string) {
  const api = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      [`GET ${F}/acoes/`]: () =>
        json(200, { acoes: ['criar_cobrancas_em_lote', 'ver_recorrencias', 'ver_suspensoes'] }),
      [`GET ${F}/recorrencias/`]: () => json(200, [recorrenciaFalsa({ acoes: ['desativar'] })]),
      [`GET ${F}/suspensoes/`]: () => json(200, [suspensaoFalsa({ acoes: ['encerrar'] })]),
      [`GET ${F}/categorias/`]: () => json(200, [CATEGORIA_MENSALIDADE]),
      [`GET ${F}/pessoas/`]: () => json(200, [PESSOA_BRUNO]),
    }),
  )
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(destino as Href))
}

async function pedirOLote() {
  await abrirEm('/cobranca/lote')
  await fireEvent.press(await screen.findByTestId(`devedor-${PESSOA_BRUNO.id}`))
  await fireEvent.press(screen.getByText('Mensalidade'))
  await fireEvent.changeText(screen.getByLabelText('Valor (R$)'), '120,00')
  await fireEvent.press(screen.getByRole('button', { name: 'Criar em lote' }))
}

const desenhada = (testID: string) =>
  fireEvent(screen.getByTestId(testID), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 200 } },
  })

describe('a confirmação na própria tela aparece inteira (RNF-21)', () => {
  it('cobrança em lote: rola só o que falta e leva o leitor de tela ao texto', async () => {
    medir(640, 200)
    await pedirOLote()
    await desenhada('lote-confirmacao')

    // Faltam 140 para o fim dela subir até 700, mais 16 de folga.
    await waitFor(() => expect(rolar).toHaveBeenCalledWith({ y: 456, animated: true }))
    expect(focar).toHaveBeenCalledTimes(1)
    expect(focar).toHaveBeenCalledWith(expect.anything(), 'focus')

    // Só a chegada rola: com a rede caindo ou a letra mudando, a pessoa pode já estar lendo outra parte.
    rolar.mockClear()
    await desenhada('lote-confirmacao')
    expect(rolar).not.toHaveBeenCalled()
    expect(focar).toHaveBeenCalledTimes(1)
  })

  it('já inteira à vista, não rola', async () => {
    medir(300, 200)
    await pedirOLote()
    await desenhada('lote-confirmacao')
    await waitFor(() => expect(focar).toHaveBeenCalledTimes(1))
    expect(rolar).not.toHaveBeenCalled()
  })

  it('maior que a tela, para no começo dela', async () => {
    medir(500, 900)
    await pedirOLote()
    await desenhada('lote-confirmacao')
    await waitFor(() => expect(rolar).toHaveBeenCalledWith({ y: 700, animated: true }))
  })

  it.each([
    ['recorrencias', `recorrencia-desativar-${recorrenciaFalsa().id}`],
    ['suspensoes', `suspensao-encerrar-${suspensaoFalsa().id}`],
  ])('no cartão de uma lista (%s), a lista rola', async (opcao, botao) => {
    medir(640, 200)
    await abrirEm(`/financeiro?opcao=${opcao}`)
    await fireEvent.press(await screen.findByTestId(botao))
    await desenhada(`${botao}-confirmacao`)
    await waitFor(() => expect(rolar).toHaveBeenCalledWith({ y: 456, animated: true }))
    expect(focar).toHaveBeenCalledTimes(1)
  })
})
