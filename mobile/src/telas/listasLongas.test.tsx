// As listas com muitos itens montam só o que está perto da tela, sem perder nada no caminho.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router, type Href } from 'expo-router'
import { Alert } from 'react-native'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  apiFinanceiroFalsa,
  CATEGORIA_MENSALIDADE,
  detalheDaCobranca,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { linhasMontadas, percorrer, rolarPara } from '@/test/listaLonga'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  abrirItens,
  abrirPermissoes,
  apiDasConcessoes,
  apiDasPermissoes,
  concessao,
  CONCESSOES,
  item,
  listaDeItens,
  rotaDeRevogar,
  rotaDosItens,
} from '@/test/permissoesFalsas'
import {
  abrirConvites,
  abrirMais,
  apiDaAdministracao,
  convite,
  CONVITES,
  idDoConvite,
  listaDeConvites,
  listaDeUsuarios,
  quantos,
  rotaDoHistoricoDoConvite,
  usuarioDoAdmin,
  USUARIOS,
} from '@/test/usuariosFalsos'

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

const numeros = (quantos: number) => Array.from({ length: quantos }, (_, indice) => indice + 1)
// As dez primeiras, que a lista nunca solta, e as sete telas de dez linhas em volta da que se vê.
const PERTO_DA_TELA = 82

describe('Usuários com muitas pessoas', () => {
  const USUARIO = /^usuario-[0-9a-f-]{36}$/
  const pessoas = numeros(200).map((numero) => usuarioDoAdmin(numero, { nome: `Pessoa ${numero}` }))
  const ordem = pessoas.map(({ id }) => `usuario-${id}`)

  async function abrir() {
    const api = apiDaAdministracao(['gerenciar_usuarios'], { [USUARIOS]: listaDeUsuarios(...pessoas) })
    await abrirMais(api)
    await fireEvent.press(await screen.findByTestId('mais-usuarios'))
    await screen.findByText('Pessoa 1')
    return api
  }

  it('abre com poucas linhas, também na segunda vez, e a busca continua à vista', async () => {
    await abrir()
    expect(linhasMontadas(USUARIO).length).toBeLessThanOrEqual(12)
    expect(screen.getByLabelText('Buscar por nome, usuário ou e-mail')).toBeOnTheScreen()

    await fireEvent.press(screen.getByTestId('usuarios-voltar'))
    await fireEvent.press(await screen.findByTestId('mais-usuarios'))
    await screen.findByText('Pessoa 1')
    expect(linhasMontadas(USUARIO).length).toBeLessThanOrEqual(12)
  })

  it('rolando até o fim, todas aparecem na ordem da API, sem montar todas de uma vez', async () => {
    await abrir()
    const { vistas, maximo } = await percorrer('usuarios-lista', USUARIO, ordem)
    expect(vistas).toEqual(ordem)
    expect(maximo).toBeLessThanOrEqual(PERTO_DA_TELA)

    await fireEvent.press(screen.getByRole('button', { name: /^Pessoa 200, / }))
    expect(await screen.findByRole('header', { name: 'Pessoa 200' })).toBeOnTheScreen()
  })
})

describe('Permissões com muitas concessões', () => {
  const CONCESSAO = /^concessao-[0-9a-f-]{36}$/
  const concessoes = numeros(120).map((numero) => concessao(numero))
  const ordem = concessoes.map(({ id }) => `concessao-${id}`)

  it('monta só as de perto da tela, e a última continua ao alcance, com "Revogar"', async () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
    const ultima = concessoes.at(-1)!
    const api = apiDasConcessoes({
      [CONCESSOES]: () => json(200, concessoes),
      [rotaDeRevogar(ultima.id)]: () => json(200, { ...ultima, acoes: [] }),
    })
    await abrirPermissoes(api)
    await screen.findByTestId(ordem[0]!)
    expect(linhasMontadas(CONCESSAO).length).toBeLessThanOrEqual(12)

    const { vistas, maximo } = await percorrer('permissoes-rolagem', CONCESSAO, ordem)
    expect(vistas).toEqual(ordem)
    expect(maximo).toBeLessThanOrEqual(PERTO_DA_TELA)

    await fireEvent.press(screen.getAllByRole('button', { name: 'Revogar' }).at(-1)!)
    await act(async () => alerta.mock.calls.at(-1)?.[2]?.[1]?.onPress?.())
    expect(quantos(api, rotaDeRevogar(ultima.id))).toBe(1)
  })
})

describe('Cargos com muitos itens', () => {
  const ITEM = /^item-[0-9a-f-]{36}$/
  const itens = numeros(150).map((numero) => item(numero, { nome: `Cargo ${numero}` }))
  const ordem = itens.map(({ id }) => `item-${id}`)

  it('o formulário aberto na linha guarda o que foi digitado depois de rolar para longe', async () => {
    const api = apiDasPermissoes(undefined, { [rotaDosItens('cargos')]: listaDeItens(...itens) })
    await abrirItens(api, 'cargos')
    await fireEvent.press(await screen.findByTestId(`item-renomear-${itens[0]!.id}`))
    await fireEvent.changeText(screen.getByLabelText('Novo nome'), 'Cargo mudado')
    expect(linhasMontadas(ITEM).length).toBeLessThanOrEqual(12)

    const { vistas } = await percorrer('itens-da-gestao', ITEM, ordem)
    expect(vistas).toEqual(ordem)
    await rolarPara('itens-da-gestao', ITEM, ordem, 0)

    expect(screen.getByLabelText('Novo nome').props.value).toBe('Cargo mudado')
  })
})

describe('Convites com muitos itens', () => {
  const CONVITE = /^convite-[0-9a-f-]{36}$/
  const convites = numeros(150).map((numero) => convite(numero))
  const ordem = convites.map(({ id }) => `convite-${id}`)

  it('o histórico aberto num convite que sai da tela continua aberto na volta', async () => {
    // Da segunda dezena: as primeiras linhas nunca saem da lista.
    const escolhido = idDoConvite(15)
    await abrirConvites(
      apiDaAdministracao(['gerenciar_convites'], {
        [CONVITES]: listaDeConvites(...convites),
        [rotaDoHistoricoDoConvite(escolhido)]: () => json(200, []),
      }),
    )
    await screen.findByTestId(ordem[0]!)
    expect(linhasMontadas(CONVITE).length).toBeLessThanOrEqual(12)

    await rolarPara('convites-lista', CONVITE, ordem, 700)
    await fireEvent.press(screen.getByTestId(`convite-historico-${escolhido}`))
    await screen.findByRole('header', { name: 'Histórico' })
    await percorrer('convites-lista', CONVITE, ordem)
    expect(screen.queryByTestId(`convite-${escolhido}`)).toBeNull()
    await rolarPara('convites-lista', CONVITE, ordem, 700)
    await rolarPara('convites-lista', CONVITE, ordem, 700)

    expect(await screen.findByRole('header', { name: 'Histórico' })).toBeOnTheScreen()
  })
})

describe('escolha entre muitas pessoas', () => {
  const PESSOA = /^devedor-[0-9a-f-]{36}$/
  const pessoas = numeros(100).map((numero) => ({
    id: `0190a0b0-0000-7000-8000-${String(numero).padStart(12, '0')}`,
    nome: `Pessoa ${numero}`,
  }))
  const CRIAR_LOTE = 'POST /api/v1/financeiro/cobrancas/lote/'

  async function abrir(destino: Href) {
    const falsa = apiFinanceiroFalsa(
      rotasBaseFinanceiro({
        'GET /api/v1/financeiro/acoes/': () =>
          json(200, { acoes: ['ver_cobrancas', 'criar_cobranca', 'criar_cobrancas_em_lote'] }),
        'GET /api/v1/financeiro/pessoas/': () => json(200, pessoas),
        'GET /api/v1/financeiro/categorias/': () => json(200, [CATEGORIA_MENSALIDADE]),
        [CRIAR_LOTE]: () => json(201, [detalheDaCobranca()]),
      }),
    )
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    await act(async () => router.push(destino))
    return falsa
  }

  const testID = (numero: number) => `devedor-${pessoas[numero - 1]!.id}`

  it('no lote, mostra em partes, e quem foi marcado continua à vista e vai no pedido', async () => {
    const falsa = await abrir('/cobranca/lote')
    await screen.findByText('Pessoa 1')
    expect(linhasMontadas(PESSOA)).toHaveLength(30)

    await fireEvent.changeText(screen.getByTestId('devedor-busca'), 'Pessoa 99')
    await fireEvent.press(screen.getByTestId(testID(99)))
    await fireEvent.changeText(screen.getByTestId('devedor-busca'), '')
    expect(screen.getByTestId(testID(99))).toBeChecked()
    expect(linhasMontadas(PESSOA)).toHaveLength(31)

    await fireEvent.press(screen.getByRole('button', { name: 'Mostrar mais (faltam 69)' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Mostrar mais (faltam 39)' }))
    await fireEvent.press(screen.getByTestId(testID(61)))
    await fireEvent.press(screen.getByRole('button', { name: 'Mostrar mais (faltam 9)' }))
    expect(linhasMontadas(PESSOA)).toEqual(numeros(100).map(testID))
    expect(screen.queryByRole('button', { name: /^Mostrar mais/ })).toBeNull()

    await fireEvent.press(screen.getByText('Mensalidade'))
    await fireEvent.changeText(screen.getByLabelText('Descrição'), 'Rateio')
    await fireEvent.press(screen.getByRole('button', { name: 'Criar em lote' }))
    await fireEvent.press(screen.getByTestId('lote-confirmar'))
    await waitFor(() => expect(falsa.pedidos.some(({ rota }) => rota === CRIAR_LOTE)).toBe(true))
    expect(falsa.pedidos.find(({ rota }) => rota === CRIAR_LOTE)?.corpo).toMatchObject({
      devedor_ids: [pessoas[98]!.id, pessoas[60]!.id],
    })
  })

  it('no campo que abre ao toque, também, e a busca alcança a última', async () => {
    await abrir('/cobranca/nova')
    await fireEvent.press(await screen.findByRole('button', { name: 'Devedor, Escolha uma pessoa' }))
    expect(linhasMontadas(PESSOA)).toHaveLength(30)
    await fireEvent.changeText(screen.getByTestId('devedor-busca'), 'Pessoa 100')
    await fireEvent.press(screen.getByTestId(testID(100)))
    await fireEvent.press(screen.getByRole('button', { name: 'Devedor, Pessoa 100' }))
    expect(screen.getByTestId(testID(100))).toBeChecked()
  })

  it('no filtro por pessoa, também', async () => {
    await abrir('/financeiro?opcao=gestao')
    await fireEvent.press(await screen.findByTestId('cobrancas-filtros'))
    await screen.findByTestId(`cobrancas-pessoa-${pessoas[0]!.id}`)
    expect(linhasMontadas(/^cobrancas-pessoa-[0-9a-f-]{36}$/)).toHaveLength(30)
  })
})
