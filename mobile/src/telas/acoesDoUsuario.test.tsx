import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'
import {
  abrirMais,
  abrirUsuario,
  ACOES_DE_ACESSO,
  apiDaAdministracao,
  idDoUsuario,
  listaDeUsuarios,
  quantos,
  rotaDaAcaoNoUsuario,
  usuarioDoAdmin,
  USUARIOS,
  type UsuarioFalso,
} from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@/test/redeFalsa').netInfoFalso)

const ID = idDoUsuario(1)
const ROTULOS = ['Desativar', 'Reativar', 'Tornar admin', 'Tirar o papel de admin']

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirRede(true)
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrir(usuario: UsuarioFalso, extras: Parameters<typeof apiDaAdministracao>[1] = {}) {
  const api = apiDaAdministracao(['gerenciar_usuarios'], {
    [USUARIOS]: listaDeUsuarios(usuario),
    ...extras,
  })
  await abrirUsuario(api, usuario.id)
  await screen.findByRole('header', { name: usuario.nome })
  return api
}

const botoesNaTela = () => ROTULOS.filter((rotulo) => screen.queryByRole('button', { name: rotulo }))
const espiarAlerta = () => jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)

describe('botões do usuário (RF-169)', () => {
  it.each([
    [['desativar', 'tornar_admin'], ['Desativar', 'Tornar admin']],
    [['desativar', 'remover_admin'], ['Desativar', 'Tirar o papel de admin']],
    [['reativar'], ['Reativar']],
    // Sobre si mesmo a API não traz "desativar" nem "remover_admin".
    [[], []],
    [['outra_coisa'], []],
  ])('com as ações %j, mostra exatamente %j', async (acoes, rotulos) => {
    await abrir(usuarioDoAdmin(1, { acoes }))
    expect(botoesNaTela()).toEqual(rotulos)
  })
})

describe('ações sobre o usuário', () => {
  it.each([
    [
      'desativar',
      'desativar',
      'Desativar',
      'Diego Lima perde o acesso agora, no site e no app, e sai de todos os aparelhos.',
      { situacao: 'INATIVO', acoes: ['reativar'] },
      'Inativo',
    ],
    [
      'reativar',
      'reativar',
      'Reativar',
      'Diego Lima volta a poder entrar.',
      { situacao: 'ATIVO', acoes: ['desativar'] },
      'Ativo',
    ],
    [
      'tornar_admin',
      'tornar-admin',
      'Tornar admin',
      'Diego Lima passa a poder tudo no sistema, inclusive gerenciar usuários e permissões.',
      { papel: 'ADMIN', acoes: ['remover_admin'] },
      'Admin',
    ],
    [
      'remover_admin',
      'remover-admin',
      'Tirar o papel de admin',
      'Diego Lima deixa de ser admin agora.',
      { papel: 'DIRETOR', acoes: ['tornar_admin'] },
      'Diretor',
    ],
  ])(
    '%s pede confirmação, envia um pedido só e reflete a resposta',
    async (acao, caminho, rotulo, texto, depois, mostrado) => {
      const alerta = espiarAlerta()
      const antes = usuarioDoAdmin(1, {
        situacao: acao === 'reativar' ? 'INATIVO' : 'ATIVO',
        papel: acao === 'remover_admin' ? 'ADMIN' : 'DIRETOR',
        acoes: [acao],
      })
      const rota = rotaDaAcaoNoUsuario(ID, caminho)
      let responder: (resposta: Response) => void = () => undefined
      const api = await abrir(antes, {
        [rota]: () => new Promise<Response>((resolver) => (responder = resolver)),
      })

      await fireEvent.press(screen.getByRole('button', { name: rotulo }))
      const [titulo, mensagem, botoes] = alerta.mock.calls[0] ?? []
      expect(titulo).toBe(rotulo)
      expect(mensagem).toBe(texto)
      expect(botoes?.map((botao) => botao.text)).toEqual(['Cancelar', rotulo])
      await act(async () => botoes?.[0]?.onPress?.())
      expect(quantos(api, rota)).toBe(0)

      await act(async () => {
        botoes?.[1]?.onPress?.()
        botoes?.[1]?.onPress?.()
      })
      expect(screen.getByRole('button', { name: rotulo })).toBeDisabled()
      expect(quantos(api, rota)).toBe(1)

      const listas = quantos(api, USUARIOS)
      const atualizado = { ...antes, ...depois }
      api.rotas[USUARIOS] = listaDeUsuarios(atualizado)
      await act(async () => responder(json(200, atualizado)))
      expect(await screen.findByText(new RegExp(`^${mostrado}( ·|$)`))).toBeOnTheScreen()
      expect(screen.queryByRole('button', { name: rotulo })).toBeNull()
      await waitFor(() => expect(quantos(api, USUARIOS)).toBe(listas + 1))
    },
  )

  it('a lista mostra o estado novo ao voltar', async () => {
    const alerta = espiarAlerta()
    const inativo = usuarioDoAdmin(1, { situacao: 'INATIVO', acoes: ['reativar'] })
    const api = apiDaAdministracao(['gerenciar_usuarios'], {
      [USUARIOS]: listaDeUsuarios(usuarioDoAdmin(1)),
      [rotaDaAcaoNoUsuario(ID, 'desativar')]: () => json(200, inativo),
    })
    await abrirMais(api)
    await fireEvent.press(await screen.findByTestId('mais-usuarios'))
    await fireEvent.press(await screen.findByTestId(`usuario-${ID}`))
    await fireEvent.press(await screen.findByRole('button', { name: 'Desativar' }))
    api.rotas[USUARIOS] = listaDeUsuarios(inativo)
    await act(async () => alerta.mock.calls[0]?.[2]?.[1]?.onPress?.())
    await screen.findByRole('button', { name: 'Reativar' })
    await fireEvent.press(screen.getByTestId('usuario-voltar'))
    expect(await screen.findByText('Inativo')).toBeOnTheScreen()
  })

  it('a recusa da API mostra a mensagem dela', async () => {
    const alerta = espiarAlerta()
    await abrir(usuarioDoAdmin(1), {
      [rotaDaAcaoNoUsuario(ID, 'desativar')]: erroDaApi(409, 'JA_DESATIVADO', 'Este usuário já saiu.'),
    })
    await fireEvent.press(screen.getByRole('button', { name: 'Desativar' }))
    await act(async () => alerta.mock.calls[0]?.[2]?.[1]?.onPress?.())
    expect(await screen.findByText('Este usuário já saiu.')).toBeOnTheScreen()
  })

  it('um 403 mostra a mensagem e reconsulta só as ações', async () => {
    const alerta = espiarAlerta()
    const api = apiDaAdministracao(['gerenciar_usuarios'], {
      [USUARIOS]: listaDeUsuarios(usuarioDoAdmin(1)),
      [rotaDaAcaoNoUsuario(ID, 'tornar-admin')]: erroDaApi(403, 'PERMISSION_DENIED', 'Sem permissão.'),
    })
    await abrirMais(api)
    await fireEvent.press(await screen.findByTestId('mais-usuarios'))
    await fireEvent.press(await screen.findByTestId(`usuario-${ID}`))
    await screen.findByRole('button', { name: 'Tornar admin' })
    const acoes = quantos(api, ACOES_DE_ACESSO)
    const listas = quantos(api, USUARIOS)

    await fireEvent.press(screen.getByRole('button', { name: 'Tornar admin' }))
    await act(async () => alerta.mock.calls[0]?.[2]?.[1]?.onPress?.())
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(quantos(api, ACOES_DE_ACESSO)).toBe(acoes + 1))
    expect(quantos(api, USUARIOS)).toBe(listas)
  })

  it('sem rede, o carregado continua e os botões ficam bloqueados', async () => {
    await abrir(usuarioDoAdmin(1))
    await act(async () => definirRede(false))
    expect(screen.getByText('diego@example.org')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Desativar' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Tornar admin' })).toBeDisabled()
  })
})
