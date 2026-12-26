import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  abrirPermissoes,
  ACOES_DE_PERMISSOES,
  apiDasConcessoes,
  concessao,
  CONCESSOES,
  detalhe,
  origem,
  REFERENCIAS,
  rotaDoAcessoTotal,
  rotaDoDetalhe,
  TODAS_AS_ACOES_DE_PERMISSOES,
} from '@/test/permissoesFalsas'
import { definirRede } from '@/test/redeFalsa'
import {
  abrirMais,
  ACOES_DE_ACESSO,
  idDoUsuario,
  listaDeAparelhos,
  listaDeUsuarios,
  quantos,
  rotaDasSessoes,
  usuarioDoAdmin,
  USUARIOS,
} from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@/test/redeFalsa').netInfoFalso)

const ID = idDoUsuario(1)
const SENSIVEL = /Diego|diego@example|Tesoureiro|Gerenciar a marca/

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirRede(true)
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const criarApi = (extras: Parameters<typeof apiDasConcessoes>[0] = {}) =>
  apiDasConcessoes({
    [ACOES_DE_ACESSO]: () => json(200, { acoes: ['gerenciar_usuarios'] }),
    [ACOES_DE_PERMISSOES]: () => json(200, { acoes: TODAS_AS_ACOES_DE_PERMISSOES }),
    [USUARIOS]: listaDeUsuarios(usuarioDoAdmin(1)),
    [CONCESSOES]: () => json(200, [concessao(1)]),
    [rotaDoDetalhe(ID)]: () =>
      json(
        200,
        detalhe({
          permissoes: [
            {
              codigo: 'marca.gerenciar',
              nome: 'Gerenciar a marca',
              origens: [origem('CARGO', 'Tesoureiro')],
            },
          ],
        }),
      ),
    [rotaDasSessoes(ID)]: listaDeAparelhos(),
    ...extras,
  })

async function abrirDeMais(api: ReturnType<typeof criarApi>) {
  await abrirMais(api)
  await fireEvent.press(await screen.findByTestId('mais-usuarios'))
  await fireEvent.press(await screen.findByTestId(`usuario-${ID}`))
  await screen.findByRole('button', { name: 'Conceder acesso total' })
}

describe('segurança de permissões no app (RNF-07, RNF-17)', () => {
  it('todo pedido leva o token e no-store, sem log nem dado guardado no aparelho', async () => {
    const saidas = (['log', 'info', 'warn', 'error', 'debug'] as const).map((nivel) =>
      jest.spyOn(console, nivel).mockImplementation(() => undefined),
    )
    const api = criarApi()
    const semCache: (string | null)[] = []
    const responder = api.fetch.getMockImplementation()!
    api.fetch.mockImplementation((pedido: Request) => {
      if (/\/permissoes\//.test(pedido.url)) semCache.push(pedido.headers.get('Cache-Control'))
      return responder(pedido)
    })
    await abrirDeMais(api)
    await screen.findByText('pelo cargo Tesoureiro')

    const daArea = api.pedidos.filter((pedido) => pedido.rota.includes('/permissoes/'))
    expect(daArea.map((pedido) => pedido.rota)).toEqual(
      expect.arrayContaining([ACOES_DE_PERMISSOES, rotaDoDetalhe(ID), REFERENCIAS]),
    )
    expect(daArea.every((pedido) => pedido.autorizacao === 'Bearer cma_guardado')).toBe(true)
    expect(new Set(semCache)).toEqual(new Set(['no-store']))
    expect([...guardado.values()].join(' ')).not.toMatch(SENSIVEL)
    expect(saidas.flatMap((saida) => saida.mock.calls.flat()).join(' ')).not.toMatch(SENSIVEL)
  })

  it('um 403 no acesso total reconsulta só as ações de permissões', async () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
    const api = criarApi({ [rotaDoAcessoTotal(ID)]: erroDaApi(403, 'PERMISSION_DENIED', 'da API') })
    await abrirDeMais(api)
    const contar = () => [
      quantos(api, ACOES_DE_ACESSO),
      quantos(api, rotaDoDetalhe(ID)),
      quantos(api, USUARIOS),
    ]
    const [antes, acoes] = [contar(), quantos(api, ACOES_DE_PERMISSOES)]

    await fireEvent.press(screen.getByRole('button', { name: 'Conceder acesso total' }))
    await act(async () => alerta.mock.calls[0]?.[2]?.[1]?.onPress?.())
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(quantos(api, ACOES_DE_PERMISSOES)).toBe(acoes + 1))
    expect(contar()).toEqual(antes)
  })

  it('um 401 apaga o token e os dados, e volta à entrada', async () => {
    const api = criarApi()
    await abrirPermissoes(api)
    await screen.findByText('Cargo: Tesoureiro')
    api.rotas['POST /api/v1/permissoes/concessoes/' + concessao(1).id + '/revogar/'] = erroDaApi(
      401,
      'NOT_AUTHENTICATED',
    )
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
    await fireEvent.press(screen.getByRole('button', { name: 'Revogar' }))
    await act(async () => alerta.mock.calls[0]?.[2]?.[1]?.onPress?.())

    expect(await screen.findByTestId('entrada-botao-entrar')).toBeOnTheScreen()
    expect(guardado.has('cm.token')).toBe(false)
    expect(screen.queryByText('Cargo: Tesoureiro')).toBeNull()
  })
})
