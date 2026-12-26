import { fireEvent, screen, waitFor, within } from '@testing-library/react-native'

import { erroDaApi } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  abrirMais,
  abrirUsuario,
  ACOES_DE_ACESSO,
  apiDaAdministracao,
  idDoUsuario,
  listaDeUsuarios,
  quantos,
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
const DIEGO = usuarioDoAdmin(1)
const EVA = usuarioDoAdmin(2, {
  nome: 'Eva Souza',
  nome_de_usuario: 'eva',
  email: 'eva@example.org',
  situacao: 'INATIVO',
  papel: 'ADMIN',
  com_cargo: false,
  acoes: ['reativar'],
})

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrirLista(extras: Parameters<typeof apiDaAdministracao>[1] = {}) {
  const api = apiDaAdministracao(['gerenciar_usuarios'], {
    [USUARIOS]: listaDeUsuarios(DIEGO, EVA),
    ...extras,
  })
  await abrirMais(api)
  await fireEvent.press(await screen.findByTestId('mais-usuarios'))
  await screen.findByRole('header', { name: 'Usuários' })
  return api
}

describe('lista de usuários (RF-169)', () => {
  it('"Usuários" aparece a quem a API libera, sem "Convites" se não houver a ação', async () => {
    await abrirLista()
    await fireEvent.press(screen.getByTestId('usuarios-voltar'))
    expect(await screen.findByRole('header', { name: 'Administração' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Usuários' })).toBeOnTheScreen()
    expect(screen.queryByTestId('mais-convites')).toBeNull()
  })

  it('quem só gerencia convites não vê "Usuários"', async () => {
    await abrirMais(apiDaAdministracao(['gerenciar_convites']))
    await screen.findByTestId('mais-convites')
    expect(screen.queryByTestId('mais-usuarios')).toBeNull()
  })

  it('mostra nome, nome de usuário, situação, papel e cargo como vieram', async () => {
    await abrirLista()
    const diego = within(await screen.findByTestId(`usuario-${ID}`))
    expect(diego.getByText('Diego Lima')).toBeOnTheScreen()
    expect(diego.getByText('diego')).toBeOnTheScreen()
    expect(diego.getByText('Ativo')).toBeOnTheScreen()
    expect(diego.getByText('Diretor · Com cargo')).toBeOnTheScreen()
    const eva = within(screen.getByTestId(`usuario-${idDoUsuario(2)}`))
    expect(eva.getByText('Inativo')).toBeOnTheScreen()
    expect(eva.getByText('Admin · Sem cargo')).toBeOnTheScreen()
  })

  it('o toque abre o usuário, com os dados do item, e "Voltar" leva à lista', async () => {
    const api = await abrirLista()
    await fireEvent.press(await screen.findByTestId(`usuario-${ID}`))
    expect(await screen.findByRole('header', { name: 'Diego Lima' })).toBeOnTheScreen()
    expect(screen.getByText('diego@example.org')).toBeOnTheScreen()
    expect(quantos(api, USUARIOS)).toBeGreaterThanOrEqual(1)
    await fireEvent.press(screen.getByTestId('usuario-voltar'))
    expect(await screen.findByRole('header', { name: 'Usuários' })).toBeOnTheScreen()
  })

  it('um 403 mostra a mensagem e consulta as ações de novo', async () => {
    const api = await abrirLista({ [USUARIOS]: erroDaApi(403, 'PERMISSION_DENIED', 'Sem permissão.') })
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(quantos(api, ACOES_DE_ACESSO)).toBe(2))
  })

  it('se a lista falhar, mostra o erro e tenta de novo', async () => {
    const api = await abrirLista({ [USUARIOS]: erroDaApi(500, 'ERRO', 'A lista falhou.') })
    expect(await screen.findByText('A lista falhou.')).toBeOnTheScreen()
    api.rotas[USUARIOS] = listaDeUsuarios(DIEGO)
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByTestId(`usuario-${ID}`)).toBeOnTheScreen()
  })

  it('aberto direto um usuário que não está na lista, mostra o erro genérico', async () => {
    const api = apiDaAdministracao(['gerenciar_usuarios'], { [USUARIOS]: listaDeUsuarios(DIEGO) })
    await abrirUsuario(api, idDoUsuario(9))
    expect(await screen.findByText('Algo deu errado. Tente de novo.')).toBeOnTheScreen()
  })
})
