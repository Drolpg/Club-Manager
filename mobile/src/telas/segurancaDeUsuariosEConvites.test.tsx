import { fireEvent, screen } from '@testing-library/react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { cobrancaDoPerfil } from '@/test/painelFalso'
import {
  abrirAvisoDoPerfil,
  aparelho,
  apiDaAdministracao,
  idDoUsuario,
  listaDeAparelhos,
  listaDeUsuarios,
  perfilDeOutro,
  rotaDasCobrancasDe,
  rotaDasSessoes,
  rotaDoHistoricoDoUsuario,
  rotaDoPerfilDe,
  usuarioDoAdmin,
  USUARIOS,
} from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const ID = idDoUsuario(1)
const SENSIVEL = /Diego|diego@example|11911112222|Aparelho Secreto|Mensalidade/

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const criarApi = (extras: Parameters<typeof apiDaAdministracao>[1] = {}) =>
  apiDaAdministracao(['gerenciar_usuarios'], {
    [USUARIOS]: listaDeUsuarios(usuarioDoAdmin(1)),
    [rotaDasSessoes(ID)]: listaDeAparelhos(aparelho(1, { modelo: 'Aparelho Secreto' })),
    [rotaDoHistoricoDoUsuario(ID)]: () => json(200, []),
    [rotaDoPerfilDe(ID)]: perfilDeOutro(),
    [rotaDasCobrancasDe(ID)]: () => json(200, { itens: [cobrancaDoPerfil(2)], tem_mais: false }),
    ...extras,
  })

describe('segurança de usuários e perfis (RNF-07, RNF-17)', () => {
  it('todo pedido leva o token e no-store, sem log nem dado guardado no aparelho', async () => {
    const saidas = (['log', 'info', 'warn', 'error', 'debug'] as const).map((nivel) =>
      jest.spyOn(console, nivel).mockImplementation(() => undefined),
    )
    const api = criarApi()
    const semCache: (string | null)[] = []
    const responder = api.fetch.getMockImplementation()!
    api.fetch.mockImplementation((pedido: Request) => {
      if (/\/(acesso|relatorios\/perfil)\//.test(pedido.url)) {
        semCache.push(pedido.headers.get('Cache-Control'))
      }
      return responder(pedido)
    })
    await abrirAvisoDoPerfil(api, ID)
    await fireEvent.press(screen.getByRole('button', { name: 'Ver perfil' }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Carregar mais cobranças' }))
    await screen.findByText('Mensalidade 2')

    const daArea = api.pedidos.filter((pedido) => /\/(acesso|relatorios\/perfil)\//.test(pedido.rota))
    expect(daArea.map((pedido) => pedido.rota)).toContain(rotaDasCobrancasDe(ID))
    expect(daArea.every((pedido) => pedido.autorizacao === 'Bearer cma_guardado')).toBe(true)
    expect(new Set(semCache)).toEqual(new Set(['no-store']))
    expect([...guardado.values()].join(' ')).not.toMatch(SENSIVEL)
    const escrito = saidas.flatMap((saida) => saida.mock.calls.flat()).join(' ')
    expect(escrito).not.toMatch(SENSIVEL)
  })

  it('um 401 no perfil apaga o token e os dados, e volta à entrada', async () => {
    const api = criarApi({ [rotaDoPerfilDe(ID)]: erroDaApi(401, 'NOT_AUTHENTICATED') })
    await abrirAvisoDoPerfil(api, ID)
    await fireEvent.press(screen.getByRole('button', { name: 'Ver perfil' }))

    expect(await screen.findByTestId('entrada-botao-entrar')).toBeOnTheScreen()
    expect(guardado.has('cm.token')).toBe(false)
    expect(screen.queryByText('diego@example.org')).toBeNull()
  })
})
