import { fireEvent, screen, within } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { abrirCatalogo, apiDosCatalogos } from '@/test/catalogosFalsos'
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
  rotaDosItens,
} from '@/test/permissoesFalsas'
import { abrirRelatorios, apiDosRelatorios, pedido, PEDIDOS, paginaDePedidos } from '@/test/relatoriosFalsos'
import { TELAS } from '@/test/telasDosCatalogos'
import {
  abrirConvites,
  abrirMais,
  abrirUsuario,
  aparelho,
  apiDaAdministracao,
  convite,
  CONVITES,
  idDoUsuario,
  listaDeAparelhos,
  listaDeConvites,
  listaDeUsuarios,
  rotaDasSessoes,
  usuarioDoAdmin,
  USUARIOS,
} from '@/test/usuariosFalsos'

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

type Elemento = { props: { style?: unknown } }
const estilo = (elemento: Elemento) =>
  StyleSheet.flatten(elemento.props.style as never) as Record<string, unknown>
const oculto = { includeHiddenElements: true }
const LINHAS = { borderRadius: 22, paddingHorizontal: 16, paddingVertical: 6 }
const ICONE = { width: 42, height: 42, borderRadius: 21 }
const ID = idDoUsuario(1)

// Numa lista virtualizada o cartão é feito de faixas: a primeira e a última fecham o contorno.
function conferirFaixas(quantas: number) {
  const faixas = screen.getAllByTestId('faixa-da-gestao').map(estilo)
  expect(faixas).toHaveLength(quantas)
  expect(faixas[0]).toMatchObject({ borderTopWidth: 1, borderTopLeftRadius: 22 })
  expect(faixas.at(-1)).toMatchObject({ borderBottomWidth: 1, borderBottomLeftRadius: 22 })
}

const conferirLinha = (testID: string) =>
  expect(estilo(screen.getByTestId(`${testID}-icone`, oculto))).toMatchObject(ICONE)

describe('Usuários como no modelo (RF-169, RNF-21)', () => {
  const abrirLista = async (extras = {}) => {
    await abrirMais(
      apiDaAdministracao(['gerenciar_usuarios'], {
        [USUARIOS]: listaDeUsuarios(usuarioDoAdmin(1), usuarioDoAdmin(2, { nome: 'Eva' })),
        ...extras,
      }),
    )
    await fireEvent.press(await screen.findByTestId('mais-usuarios'))
  }

  it('é um cartão de linhas com ícone, e o botão lê todos os dados', async () => {
    await abrirLista()
    const linha = await screen.findByTestId(`usuario-${ID}`)
    conferirFaixas(2)
    conferirLinha(`usuario-${ID}`)
    expect(linha.props.accessibilityLabel).toBe('Diego Lima, Ativo, diego, Diretor · Com cargo')
  })

  it('enquanto carrega, anuncia', async () => {
    await abrirLista({ [USUARIOS]: () => new Promise<Response>(() => undefined) })
    expect(await screen.findByLabelText('Carregando')).toBeOnTheScreen()
  })

  it.each([1, 1.3, 2])('o usuário aberto tem destaque e barra, com a letra a %s', async (escala) => {
    mockEscala = escala
    const api = apiDaAdministracao(['gerenciar_usuarios'], {
      [USUARIOS]: listaDeUsuarios(usuarioDoAdmin(1)),
      [rotaDasSessoes(ID)]: listaDeAparelhos(aparelho(1)),
    })
    await abrirUsuario(api, ID)
    const destaque = within(await screen.findByTestId('destaque-do-usuario'))
    expect(destaque.getByRole('header', { name: 'Diego Lima' })).toBeOnTheScreen()
    expect(destaque.getByText('Ativo')).toBeOnTheScreen()
    expect(destaque.getByText('Diretor · Com cargo')).toBeOnTheScreen()
    const barra = within(screen.getByTestId('acoes-do-usuario'))
    expect(barra.getAllByRole('button').map((botao) => botao.props.accessibilityLabel)).toEqual([
      'Desativar',
      'Tornar admin',
    ])
    const direcao = escala > 1.3 ? 'column' : 'row'
    expect(estilo(barra.getByTestId('linha-de-acoes')).flexDirection).toBe(direcao)
    await screen.findByText('Aparelho 1 · Android')
    expect(estilo(screen.getByTestId('aparelhos-lista'))).toMatchObject(LINHAS)
  })

  it('sem ações, não há barra', async () => {
    const api = apiDaAdministracao(['gerenciar_usuarios'], {
      [USUARIOS]: listaDeUsuarios(usuarioDoAdmin(1, { acoes: [] })),
    })
    await abrirUsuario(api, ID)
    await screen.findByTestId('destaque-do-usuario')
    expect(screen.queryByTestId('acoes-do-usuario')).toBeNull()
  })
})

describe('os catálogos como no modelo (RF-169, RNF-21)', () => {
  it.each(TELAS)('$nome: os itens são linhas com ícone de um cartão só', async (tela) => {
    await abrirCatalogo(apiDosCatalogos({ [tela.lista]: tela.itens }), tela.rota, tela.titulo)
    await screen.findByText(tela.carregado)
    expect(estilo(screen.getAllByTestId('itens-da-gestao')[0]!)).toMatchObject(LINHAS)
    expect(screen.getAllByTestId(/-icone$/, oculto).length).toBeGreaterThanOrEqual(2)
  })

  it.each(['cargos', 'setores'] as const)('%s também', async (tipo) => {
    const api = apiDasPermissoes(undefined, { [rotaDosItens(tipo)]: listaDeItens(item(1), item(2)) })
    await abrirItens(api, tipo)
    await screen.findByTestId(`item-${item(1).id}`)
    conferirFaixas(2)
    conferirLinha(`item-${item(1).id}`)
  })

  it('a falha traz "Tentar de novo" num cartão', async () => {
    const tela = TELAS[1]!
    await abrirCatalogo(
      apiDosCatalogos({ [tela.lista]: erroDaApi(500, 'ERRO', 'A lista falhou.') }),
      tela.rota,
      tela.titulo,
    )
    expect(await screen.findByText('A lista falhou.')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeOnTheScreen()
  })
})

describe('Permissões, Convites, Aparelhos e Relatórios como no modelo (RNF-21)', () => {
  it('as concessões são linhas com ícone, com "Revogar" na própria linha', async () => {
    await abrirPermissoes(apiDasConcessoes({ [CONCESSOES]: () => json(200, [concessao(1)]) }))
    const linha = await screen.findByTestId(`concessao-${concessao(1).id}`)
    expect(within(linha).getByRole('button', { name: 'Revogar' })).toBeOnTheScreen()
    conferirLinha(`concessao-${concessao(1).id}`)
  })

  it('cada convite é um cartão, com a situação à direita', async () => {
    const api = apiDaAdministracao(['gerenciar_convites'], {
      [CONVITES]: listaDeConvites(convite(1), convite(2, { acoes: [] })),
    })
    await abrirConvites(api)
    const cartao = await screen.findByTestId(`convite-${convite(1).id}`)
    expect(estilo(cartao)).toMatchObject({ borderRadius: 22, padding: 20 })
    expect(within(cartao).getByLabelText('Situação: Ativo')).toBeOnTheScreen()
  })

  it('"Meus aparelhos" é um cartão de linhas com ícone', async () => {
    const api = apiDaAdministracao([], { [rotaDasSessoes()]: listaDeAparelhos(aparelho(1), aparelho(2)) })
    await abrirMais(api)
    await fireEvent.press(await screen.findByTestId('mais-aparelhos'))
    await screen.findByText('Aparelho 1 · Android')
    expect(estilo(screen.getByTestId('aparelhos-lista'))).toMatchObject(LINHAS)
    conferirLinha(`aparelho-${aparelho(1).id}`)
  })

  it('os relatórios pedidos são linhas com ícone, com a situação em selo', async () => {
    await abrirRelatorios(apiDosRelatorios({ [PEDIDOS]: paginaDePedidos([pedido(1)]) }))
    const linha = await screen.findByTestId(`pedido-${pedido(1).id}`)
    expect(within(linha).getByLabelText('Situação: Pronto')).toBeOnTheScreen()
    conferirLinha(`pedido-${pedido(1).id}`)
  })
})
