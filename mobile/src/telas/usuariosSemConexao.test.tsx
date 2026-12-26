import { act, fireEvent, screen } from '@testing-library/react-native'

import { json } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'
import {
  abrirAvisoDoPerfil,
  abrirMais,
  abrirUsuario,
  aparelho,
  apiDaAdministracao,
  idDoUsuario,
  listaDeAparelhos,
  listaDeUsuarios,
  perfilDeOutro,
  quantos,
  rotaDasSessoes,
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
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@/test/redeFalsa').netInfoFalso)

const ID = idDoUsuario(1)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirRede(true)
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
  definirRede(true)
})

const criarApi = () =>
  apiDaAdministracao(['gerenciar_usuarios'], {
    [USUARIOS]: listaDeUsuarios(usuarioDoAdmin(1)),
    [rotaDasSessoes(ID)]: listaDeAparelhos(aparelho(1)),
    [rotaDasSessoes()]: listaDeAparelhos(aparelho(2, { atual: true })),
    [rotaDoPerfilDe(ID)]: perfilDeOutro(),
    'GET /api/v1/acesso/nunca/': () => json(200, []),
  })

const bloqueados = (...nomes: string[]) => {
  for (const nome of nomes) expect(screen.getByRole('button', { name: nome })).toBeDisabled()
}

describe('usuários sem conexão (RF-171)', () => {
  it('na tela do usuário, o carregado continua e os botões de API ficam bloqueados', async () => {
    await abrirUsuario(criarApi(), ID)
    await screen.findByText('Aparelho 1 · Android')

    await act(async () => definirRede(false))

    expect(screen.getByText('Aparelho 1 · Android')).toBeOnTheScreen()
    expect(screen.getByText('diego@example.org')).toBeOnTheScreen()
    bloqueados('Desativar', 'Tornar admin', 'Encerrar', 'Encerrar todas', 'Ver histórico')
  })

  it('em "Meus aparelhos", encerrar e sair de todos ficam bloqueados', async () => {
    await abrirMais(criarApi())
    await fireEvent.press(screen.getByRole('button', { name: 'Meus aparelhos' }))
    await screen.findByText('Aparelho 2 · Android')

    await act(async () => definirRede(false))

    bloqueados('Encerrar', 'Sair de todos os aparelhos')
  })

  it('no aviso do perfil, "Ver perfil" fica bloqueado e "Cancelar" continua', async () => {
    const api = criarApi()
    await abrirAvisoDoPerfil(api, ID)

    await act(async () => definirRede(false))

    bloqueados('Ver perfil')
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeEnabled()
    expect(quantos(api, rotaDoPerfilDe(ID))).toBe(0)
  })

  it('o perfil carregado continua, com "Carregar mais" bloqueado', async () => {
    await abrirAvisoDoPerfil(criarApi(), ID)
    await fireEvent.press(screen.getByRole('button', { name: 'Ver perfil' }))
    await screen.findByText('Mensalidade 1')

    await act(async () => definirRede(false))

    expect(screen.getByText('Mensalidade 1')).toBeOnTheScreen()
    bloqueados('Carregar mais cobranças')
  })
})
