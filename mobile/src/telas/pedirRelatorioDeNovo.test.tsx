import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  abrirRelatorios,
  apiDosRelatorios,
  idDoPedido,
  naFila,
  pedido,
  PEDIDOS,
  rotaDoPedido,
  TIPOS,
  type PedidoFalso,
} from '@/test/relatoriosFalsos'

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
})

afterEach(() => {
  jest.restoreAllMocks()
})

const AVISO = 'Pedido na fila. Você recebe um aviso quando o arquivo ficar pronto.'
const REPETIR = `POST /api/v1/relatorios/pedidos/${idDoPedido(1)}/repetir/`

const parado = (parcial: Partial<PedidoFalso> = {}) =>
  pedido(1, {
    situacao: 'EXPIRADO',
    expira_em: null,
    disponivel: false,
    acoes: ['pedir_de_novo'],
    ...parcial,
  })

async function abrir(item: PedidoFalso, repetir: Responder) {
  const itens = [item]
  const api = apiDosRelatorios({
    [PEDIDOS]: () => json(200, { itens, tem_mais: false }),
    [REPETIR]: async (requisicao) => {
      const resposta = await repetir(requisicao)
      if (resposta.status === 202) itens.unshift(naFila(2))
      return resposta
    },
  })
  await abrirRelatorios(api)
  await screen.findByTestId(`pedido-${idDoPedido(1)}`)
  return api
}

const aceito: Responder = () => json(202, naFila(2))
const botao = () => screen.getByRole('button', { name: 'Pedir de novo' })
const feitos = (api: ReturnType<typeof apiDosRelatorios>, rota: string) =>
  api.pedidos.filter((feito) => feito.rota === rota)

describe('pedir de novo (RF-168, RF-146)', () => {
  it.each([
    ['EXPIRADO', 'PERIODO', { de: '2026-11-01', ate: '2026-11-30' }],
    ['FALHOU', 'PERIODO_E_PENDENTES', { de: '2026-11-01', ate: '2026-11-30', so_pendentes: true }],
    ['EXPIRADO', 'MESES', { de: '2026-10-01', ate: '2026-12-31' }],
    ['FALHOU', 'NENHUM', {}],
  ])('um pedido %s da forma %s é repetido no servidor, sem corpo', async (situacao, _forma, parametros) => {
    const api = await abrir(parado({ situacao, parametros }), aceito)
    await fireEvent.press(botao())

    expect(await screen.findByText(AVISO)).toBeOnTheScreen()
    expect(feitos(api, REPETIR).map((feito) => feito.corpo)).toEqual([null])
    await screen.findByTestId(`pedido-${idDoPedido(2)}`)
    const cartoes = screen.getAllByTestId(/^pedido-/).map((cartao) => cartao.props.testID)
    expect(cartoes).toEqual([`pedido-${idDoPedido(2)}`, `pedido-${idDoPedido(1)}`])
  })

  it('o botão segue só as ações da API', async () => {
    await abrir(parado({ acoes: [] }), aceito)

    expect(screen.queryByRole('button', { name: 'Pedir de novo' })).toBeNull()
  })

  it('fica bloqueado enquanto o envio não responde', async () => {
    let responder: (resposta: Response) => void = () => undefined
    const api = await abrir(parado(), () => new Promise<Response>((feito) => (responder = feito)))
    await fireEvent.press(botao())

    await waitFor(() => expect(botao()).toBeDisabled())
    await fireEvent.press(botao())
    expect(feitos(api, REPETIR)).toHaveLength(1)

    await act(async () => responder(json(202, naFila(2))))
    await waitFor(() => expect(botao()).not.toBeDisabled())
  })

  it('o limite de três aparece no item', async () => {
    await abrir(parado(), erroDaApi(409, 'PEDIDOS_EM_ANDAMENTO'))
    await fireEvent.press(botao())

    const cartao = within(screen.getByTestId(`pedido-${idDoPedido(1)}`))
    expect(await cartao.findByText(/^Você já tem três relatórios/)).toBeOnTheScreen()
    expect(screen.queryByText(AVISO)).toBeNull()
  })

  it('um parâmetro que deixou de valer mostra o motivo que a API deu', async () => {
    const motivo = 'O período começa depois de hoje.'
    await abrir(parado(), erroDaApi(400, 'VALIDATION_ERROR', 'inválido', { de: [motivo] }))
    await fireEvent.press(botao())

    expect(await screen.findByText(motivo)).toBeOnTheScreen()
  })

  it('quem perdeu a permissão vê a mensagem, e a lista e os tipos são consultados de novo', async () => {
    const api = await abrir(parado(), erroDaApi(403, 'PERMISSION_DENIED'))
    await fireEvent.press(botao())

    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(feitos(api, PEDIDOS)).toHaveLength(2))
    await waitFor(() => expect(feitos(api, TIPOS)).toHaveLength(2))
  })

  it('o pedido do aviso que falhou também pode ser pedido de novo', async () => {
    const falho = parado({ situacao: 'FALHOU' })
    const api = apiDosRelatorios({
      [rotaDoPedido(idDoPedido(1))]: () => json(200, falho),
      [REPETIR]: aceito,
    })
    await abrirRelatorios(api)
    await act(async () => router.setParams({ pedido: idDoPedido(1) }))
    const secao = within(await screen.findByTestId('pedido-do-aviso'))
    await fireEvent.press(await secao.findByRole('button', { name: 'Pedir de novo' }))

    expect(await secao.findByText(AVISO)).toBeOnTheScreen()
  })
})
