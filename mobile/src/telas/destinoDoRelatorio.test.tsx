import { act, fireEvent, screen, within } from '@testing-library/react-native'

import { destinoDoItem } from '@/notificacoes/destino'
import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { caixaFalsa, notificacao } from '@/test/caixaFalsa'
import { limparNotificacoes, tocarNoAviso } from '@/test/notificacoesFalsas'
import {
  apiDosRelatorios,
  idDoPedido,
  naFila,
  paginaDePedidos,
  pedido,
  PEDIDOS,
  rotaDoPedido,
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

const ID = idDoPedido(7)
const AVISO = notificacao({ titulo: 'Relatório pronto', item_tipo: 'pedido_de_relatorio', item_id: ID })
const responde = (item: PedidoFalso): Responder => () => json(200, item)

function criarApi(doAviso: Responder, extras: Record<string, Responder> = {}) {
  return apiDosRelatorios({
    ...caixaFalsa([AVISO]).rotas,
    [PEDIDOS]: paginaDePedidos([pedido(1)]),
    [rotaDoPedido(ID)]: doAviso,
    ...extras,
  })
}

async function abrirPelaCaixa(api: ReturnType<typeof criarApi>) {
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  await fireEvent.press(screen.getByRole('tab', { name: /^Notificações/ }))
  await fireEvent.press(await screen.findByText('Relatório pronto'))
  await screen.findByRole('header', { name: 'Pedido do aviso' })
}

const secaoDoAviso = () => within(screen.getByTestId('pedido-do-aviso'))

describe('destino do aviso de relatório (RF-160, RF-168)', () => {
  it('leva o pedido aos relatórios pelo ponto único de destino', () => {
    expect(destinoDoItem('pedido_de_relatorio', ID)).toEqual({
      pathname: '/relatorios',
      params: { pedido: ID },
    })
  })

  it('pela caixa, mostra o pedido mesmo fora da primeira página, e "Voltar" leva à caixa', async () => {
    await abrirPelaCaixa(criarApi(responde(pedido(7))))

    expect(await secaoDoAviso().findByText('Extrato · PDF')).toBeOnTheScreen()
    expect(secaoDoAviso().getByRole('button', { name: 'Abrir' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('button', { name: 'Marcar todas como lidas' })).toBeOnTheScreen()
  })

  it('o toque no push abre o pedido, e "Voltar" leva à caixa', async () => {
    await abrirApp(criarApi(responde(pedido(7))))
    await screen.findByText(/^Olá/)
    await act(async () => tocarNoAviso(AVISO.id))

    expect(await screen.findByRole('header', { name: 'Pedido do aviso' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('button', { name: 'Marcar todas como lidas' })).toBeOnTheScreen()
  })

  it.each([
    ['FALHOU', 'Falhou'],
    ['EXPIRADO', 'Expirado'],
  ])('um aviso de pedido %s mostra a situação, sem "Abrir"', async (situacao, texto) => {
    const parado = pedido(7, { situacao, expira_em: null, disponivel: false, acoes: ['pedir_de_novo'] })
    await abrirPelaCaixa(criarApi(responde(parado)))

    expect(await secaoDoAviso().findByText(texto)).toBeOnTheScreen()
    expect(secaoDoAviso().queryByRole('button', { name: 'Abrir' })).toBeNull()
  })

  it('o pedido que a API recusa mostra a mensagem na seção, e o resto da tela continua', async () => {
    await abrirPelaCaixa(criarApi(erroDaApi(403, 'PERMISSION_DENIED')))

    expect(await secaoDoAviso().findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    expect(await screen.findByRole('button', { name: 'Pedir' })).toBeOnTheScreen()
    expect(screen.getByTestId(`pedido-${idDoPedido(1)}`)).toBeOnTheScreen()
  })

  it('o pedido do aviso em andamento também é acompanhado', async () => {
    const api = criarApi(responde(naFila(7)), { [PEDIDOS]: paginaDePedidos([]) })
    await abrirPelaCaixa(api)
    expect(await secaoDoAviso().findByText('Na fila')).toBeOnTheScreen()

    api.rotas[rotaDoPedido(ID)] = responde(pedido(7))
    await act(() => jest.advanceTimersByTimeAsync(3000))

    expect(await secaoDoAviso().findByText('Pronto')).toBeOnTheScreen()
  })
})
