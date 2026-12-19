import { act, fireEvent, screen, within } from '@testing-library/react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  abrirRelatorios,
  apiDosRelatorios,
  idDoPedido,
  naFila,
  paginaDePedidos,
  pedido,
  PEDIDOS,
  PEDIR,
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

async function item(numero: number) {
  return within(await screen.findByTestId(`pedido-${idDoPedido(numero)}`))
}

describe('"Meus relatórios" (RF-168, RF-146)', () => {
  it('sem pedidos, mostra o texto de lista vazia', async () => {
    await abrirRelatorios(apiDosRelatorios())

    expect(await screen.findByText('Você ainda não pediu nenhum relatório.')).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'Meus relatórios' })).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Carregar mais' })).toBeNull()
  })

  it('o pedido pronto mostra tipo, formato, período, quando foi pedido, até quando vale e "Abrir"', async () => {
    await abrirRelatorios(apiDosRelatorios({ [PEDIDOS]: paginaDePedidos([pedido(1)]) }))
    const pronto = await item(1)

    expect(pronto.getByText('Extrato · PDF')).toBeOnTheScreen()
    expect(pronto.getByText('Pronto')).toBeOnTheScreen()
    expect(pronto.getByText('01/11/2026 a 30/11/2026')).toBeOnTheScreen()
    expect(pronto.getByText('Pedido em 10/12/2026 14:05')).toBeOnTheScreen()
    expect(pronto.getByText('Disponível até 17/12/2026 14:06')).toBeOnTheScreen()
    expect(pronto.getByRole('button', { name: 'Abrir' })).toBeOnTheScreen()
  })

  it('as outras situações não têm prazo nem "Abrir", e o período diz "só pendentes"', async () => {
    const semArquivo = { expira_em: null, disponivel: false, acoes: [] }
    const itens = [
      naFila(1, { parametros: { de: '2026-11-01', ate: '2026-11-30', so_pendentes: true } }),
      naFila(2, { situacao: 'GERANDO' }),
      pedido(3, { ...semArquivo, situacao: 'FALHOU' }),
      pedido(4, { ...semArquivo, situacao: 'EXPIRADO', parametros: {} }),
    ]
    await abrirRelatorios(apiDosRelatorios({ [PEDIDOS]: paginaDePedidos(itens) }))

    expect((await item(1)).getByText('Na fila')).toBeOnTheScreen()
    expect((await item(1)).getByText('01/11/2026 a 30/11/2026, só pendentes')).toBeOnTheScreen()
    expect((await item(2)).getByText('Gerando')).toBeOnTheScreen()
    expect((await item(3)).getByText('Falhou')).toBeOnTheScreen()
    expect((await item(4)).getByText('Expirado')).toBeOnTheScreen()
    expect((await item(4)).queryByText(/ a /)).toBeNull()
    expect(screen.queryByText(/^Disponível até/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Abrir' })).toBeNull()
  })

  it('um "Pronto" sem arquivo disponível diz que ele não está disponível', async () => {
    const vencido = pedido(1, { disponivel: false, acoes: [] })
    await abrirRelatorios(apiDosRelatorios({ [PEDIDOS]: paginaDePedidos([vencido]) }))
    const cartao = await item(1)

    expect(cartao.getByText('O arquivo deste relatório não está disponível.')).toBeOnTheScreen()
    expect(cartao.queryByText(/^Disponível até/)).toBeNull()
    expect(cartao.queryByRole('button', { name: 'Abrir' })).toBeNull()
  })

  it('"Abrir" segue só as ações que a API informa', async () => {
    const semAcao = pedido(1, { acoes: [] })
    await abrirRelatorios(apiDosRelatorios({ [PEDIDOS]: paginaDePedidos([semAcao]) }))

    expect((await item(1)).queryByRole('button', { name: 'Abrir' })).toBeNull()
  })

  it('"Carregar mais" pede a página seguinte a partir do último e some no fim', async () => {
    const consultas: string[] = []
    await abrirRelatorios(
      apiDosRelatorios({
        [PEDIDOS]: (requisicao) => {
          const busca = new URL(requisicao.url).searchParams
          consultas.push(busca.toString())
          return busca.has('antes')
            ? json(200, { itens: [pedido(2)], tem_mais: false })
            : json(200, { itens: [pedido(1)], tem_mais: true })
        },
      }),
    )
    await fireEvent.press(await screen.findByRole('button', { name: 'Carregar mais' }))

    expect(await screen.findByTestId(`pedido-${idDoPedido(2)}`)).toBeOnTheScreen()
    expect(screen.getByTestId(`pedido-${idDoPedido(1)}`)).toBeOnTheScreen()
    expect(consultas).toEqual(['limite=20', `limite=20&antes=${idDoPedido(1)}`])
    expect(screen.queryByRole('button', { name: 'Carregar mais' })).toBeNull()
  })

  it('o pedido aceito aparece no topo da lista', async () => {
    const itens = [pedido(1)]
    await abrirRelatorios(
      apiDosRelatorios({
        [PEDIDOS]: () => json(200, { itens, tem_mais: false }),
        [PEDIR]: () => {
          const novo = naFila(2)
          itens.unshift(novo)
          return json(202, novo)
        },
      }),
    )
    await screen.findByTestId(`pedido-${idDoPedido(1)}`)
    await fireEvent.press(await screen.findByRole('button', { name: 'Pedir' }))

    await screen.findByTestId(`pedido-${idDoPedido(2)}`)
    const cartoes = screen.getAllByTestId(/^pedido-/).map((cartao) => cartao.props.testID)
    expect(cartoes).toEqual([`pedido-${idDoPedido(2)}`, `pedido-${idDoPedido(1)}`])
  })

  it('falha na lista mostra a mensagem e "Tentar de novo", e o pedido continua disponível', async () => {
    const api = apiDosRelatorios({ [PEDIDOS]: erroDaApi(500, 'ERRO', 'Sem lista agora.') })
    await abrirRelatorios(api)
    expect(await screen.findByText('Sem lista agora.')).toBeOnTheScreen()
    expect(await screen.findByRole('button', { name: 'Pedir' })).toBeOnTheScreen()

    api.rotas[PEDIDOS] = paginaDePedidos([pedido(1)])
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))

    expect(await screen.findByTestId(`pedido-${idDoPedido(1)}`)).toBeOnTheScreen()
  })

  it('puxar para atualizar consulta a lista de novo', async () => {
    const api = apiDosRelatorios({ [PEDIDOS]: paginaDePedidos([pedido(1)]) })
    await abrirRelatorios(api)
    await screen.findByTestId(`pedido-${idDoPedido(1)}`)
    api.rotas[PEDIDOS] = paginaDePedidos([pedido(2), pedido(1)])

    await act(async () => screen.getByTestId('relatorios-rolagem').props.refreshControl.props.onRefresh())

    expect(await screen.findByTestId(`pedido-${idDoPedido(2)}`)).toBeOnTheScreen()
  })
})
