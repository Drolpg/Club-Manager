// Ler um relatório do clube na tela, com os números do arquivo (RF-205, RN-058).
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'

import { diaDeHoje } from '@/formatos/calendario'
import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'
import {
  abrirRelatorios,
  apiDosRelatorios,
  escolher,
  EXTRATO,
  extratoNaTela,
  INADIMPLENCIA,
  linhasDoExtrato,
  MEUS_DADOS,
  naFila,
  NA_TELA,
  PEDIR,
  TIPOS,
} from '@/test/relatoriosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@/test/redeFalsa').netInfoFalso)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirRede(true)
  guardado.set('cm.token', 'cma_guardado')
})

const consultas: string[] = []

/** Responde ao relatório e guarda os parâmetros de cada consulta. */
function naTela(responder: (consulta: URLSearchParams) => Response): Responder {
  consultas.length = 0
  return (pedido) => {
    const { searchParams } = new URL(pedido.url)
    consultas.push(searchParams.toString())
    return responder(searchParams)
  }
}

const tocar = (nome: string) => fireEvent.press(screen.getByRole('button', { name: nome }))

async function verOutubro(extras: Record<string, Responder>) {
  const api = apiDosRelatorios(extras)
  await abrirRelatorios(api)
  await escolher('Extrato')
  await fireEvent.changeText(screen.getByTestId('relatorio-mes'), '10/2026')
  await tocar('Ver na tela')
  return api
}

describe('relatório na tela', () => {
  it('abre com o resumo e um cartão por linha, cada valor pelo tipo da coluna', async () => {
    const api = await verOutubro({ [NA_TELA]: naTela(() => json(200, extratoNaTela())) })

    expect(await screen.findByRole('header', { name: 'Lançamentos' })).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'Extrato' })).toBeOnTheScreen()
    expect(screen.getByText('01/10/2026 a 31/10/2026')).toBeOnTheScreen()
    expect(screen.getByText('R$\u00a010,00')).toBeOnTheScreen()
    const [primeira] = screen.getAllByTestId('linha-do-relatorio')
    const cartao = within(primeira!)
    for (const texto of ['Entrada 1', '05/10/2026', '-R$\u00a01.234,50', '1.200', 'Não', 'cru']) {
      expect(cartao.getByText(texto)).toBeOnTheScreen()
    }
    // O título do cartão não repete o rótulo, e a coluna vazia fica de fora.
    expect(cartao.queryByText('Tipo')).toBeNull()
    expect(cartao.queryByText('Contraparte')).toBeNull()
    // Uma consulta só: a tela usa o que o formulário acabou de buscar.
    expect(consultas).toEqual(['tipo=EXTRATO&mes=2026-10'])
    expect(api.pedidos.filter(({ rota }) => rota === PEDIR)).toHaveLength(0)
  })

  it('dali, pede o arquivo com os mesmos parâmetros', async () => {
    const api = await verOutubro({
      [NA_TELA]: naTela(() => json(200, extratoNaTela())),
      [PEDIR]: () => json(202, naFila(1)),
    })
    await fireEvent.press(await screen.findByRole('button', { name: 'Pedir em CSV' }))
    expect(await screen.findByText(/^Pedido na fila/)).toBeOnTheScreen()
    expect(api.pedidos.find(({ rota }) => rota === PEDIR)?.corpo).toEqual({
      tipo: 'EXTRATO',
      formato: 'CSV',
      parametros: { mes: '2026-10' },
    })
  })

  it('carrega o resto em partes', async () => {
    await verOutubro({
      [NA_TELA]: naTela((consulta) =>
        json(
          200,
          consulta.has('tabela')
            ? extratoNaTela({ linhas: linhasDoExtrato(4, 2), a_partir_de: 3, total_de_linhas: 1005 })
            : extratoNaTela({ linhas: linhasDoExtrato(1, 3), total_de_linhas: 1005 }),
        ),
      ),
    })
    expect(await screen.findByText('Mostrando 3 de 1.005 linhas.')).toBeOnTheScreen()
    await tocar('Carregar mais')
    expect(await screen.findByText('Mostrando 5 de 1.005 linhas.')).toBeOnTheScreen()
    expect(screen.getByText('Entrada 5')).toBeOnTheScreen()
    expect(consultas.at(-1)).toBe('tipo=EXTRATO&mes=2026-10&tabela=0&a_partir_de=3')
  })

  // O segundo caso é o de uma linha que saiu e outra que entrou: só a versão conta.
  it.each([4, 5])('se ele mudou entre as partes, avisa em vez de emendar (%i)', async (total) => {
    await verOutubro({
      [NA_TELA]: naTela((consulta) =>
        json(
          200,
          consulta.has('tabela')
            ? extratoNaTela({
                linhas: linhasDoExtrato(4, 1),
                a_partir_de: 3,
                total_de_linhas: total,
                versao: 'v2',
              })
            : extratoNaTela({ linhas: linhasDoExtrato(1, 3), total_de_linhas: 5 }),
        ),
      ),
    })
    await fireEvent.press(await screen.findByRole('button', { name: 'Carregar mais' }))
    expect(await screen.findByText(/^Este relatório mudou enquanto você lia/)).toBeOnTheScreen()
    expect(screen.queryByText('Entrada 4')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Carregar mais' })).toBeNull()
  })

  it('a parte que falha diz por quê e pode ser pedida de novo', async () => {
    let falhar = true
    await verOutubro({
      [NA_TELA]: naTela((consulta) => {
        if (consulta.has('tabela') && falhar) return erroDaApi(500, 'INTERNAL_ERROR')()
        const doFim = { linhas: linhasDoExtrato(4, 2), a_partir_de: 3 }
        const doComeco = { linhas: linhasDoExtrato(1, 3) }
        return json(
          200,
          extratoNaTela({ ...(consulta.has('tabela') ? doFim : doComeco), total_de_linhas: 5 }),
        )
      }),
    })
    await fireEvent.press(await screen.findByRole('button', { name: 'Carregar mais' }))
    const deNovo = await screen.findByRole('button', { name: 'Tentar de novo' })
    falhar = false
    await fireEvent.press(deNovo)
    expect(await screen.findByText('Entrada 5')).toBeOnTheScreen()
  })

  it('o período vazio diz isso, sem tabela em branco', async () => {
    await verOutubro({
      [NA_TELA]: naTela(() => json(200, extratoNaTela({ linhas: [], total_de_linhas: 0 }))),
    })
    expect(await screen.findByText('Nenhum registro neste relatório.')).toBeOnTheScreen()
    expect(screen.getByText('Saldo no início')).toBeOnTheScreen()
    expect(screen.queryByRole('header', { name: 'Lançamentos' })).toBeNull()
  })

  it('a recusa do período fica no formulário, com a saída pelo arquivo', async () => {
    const texto = 'Na tela cabem até 12 meses. Para um período maior, peça o PDF ou o CSV.'
    await verOutubro({ [NA_TELA]: erroDaApi(400, 'VALIDATION_ERROR', 'x', { ate: [texto] }) })
    expect(await screen.findByText(texto)).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'Relatórios' })).toBeOnTheScreen()
    expect(screen.queryByTestId('relatorio-na-tela')).toBeNull()
  })

  it('o toque repetido abre uma tela só', async () => {
    let responder: (resposta: Response) => void = () => undefined
    await verOutubro({ [NA_TELA]: () => new Promise<Response>((ok) => (responder = ok)) })
    expect(screen.getByRole('button', { name: 'Ver na tela' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Pedir' })).toBeDisabled()
    await act(async () => responder(json(200, extratoNaTela())))
    await screen.findByTestId('relatorio-na-tela')
    await fireEvent.press(screen.getByTestId('relatorio-na-tela-voltar'))
    expect(screen.queryByTestId('relatorio-na-tela')).toBeNull()
  })

  it('sem rede, o que foi carregado continua e as ações esperam', async () => {
    await verOutubro({
      [NA_TELA]: naTela(() => json(200, extratoNaTela({ total_de_linhas: 900 }))),
    })
    await screen.findByText('Entrada 1')
    await act(async () => definirRede(false))
    expect(screen.getByText('Entrada 1')).toBeOnTheScreen()
    for (const nome of ['Pedir em PDF', 'Pedir em CSV', 'Carregar mais']) {
      expect(screen.getByRole('button', { name: nome })).toBeDisabled()
    }
  })
})

describe('atalhos', () => {
  it('abrem o extrato do mês e a inadimplência com um toque', async () => {
    const api = apiDosRelatorios({
      [TIPOS]: () => json(200, [EXTRATO, INADIMPLENCIA, MEUS_DADOS]),
      [NA_TELA]: naTela(() => json(200, extratoNaTela())),
    })
    await abrirRelatorios(api)
    await fireEvent.press(await screen.findByRole('button', { name: 'Extrato do mês' }))
    await fireEvent.press(await screen.findByTestId('relatorio-na-tela-voltar'))
    await fireEvent.press(await screen.findByRole('button', { name: 'Inadimplência de hoje' }))
    await screen.findByTestId('relatorio-na-tela')
    await waitFor(() =>
      expect(consultas).toEqual([`tipo=EXTRATO&mes=${diaDeHoje().slice(0, 7)}`, 'tipo=INADIMPLENCIA']),
    )
  })

  it('quem só tem "Meus dados" não vê atalho nem "Ver na tela"', async () => {
    await abrirRelatorios(apiDosRelatorios({ [TIPOS]: () => json(200, [MEUS_DADOS]) }))
    await screen.findByRole('button', { name: 'Pedir' })
    expect(screen.queryByText('Ver agora')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Ver na tela' })).toBeNull()
  })
})
