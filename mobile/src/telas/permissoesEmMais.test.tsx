import { focusManager } from '@tanstack/react-query'
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'

import { erroDaApi } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  abrirItens,
  ACOES_DE_PERMISSOES,
  apiDasPermissoes,
  rotaDeCriarItem,
  rotaDosItens,
} from '@/test/permissoesFalsas'
import { definirRede } from '@/test/redeFalsa'
import { abrirMais, ACOES_DE_ACESSO, quantos } from '@/test/usuariosFalsos'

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

afterEach(() => {
  focusManager.setFocused(undefined)
  jest.restoreAllMocks()
})

const BOTOES = ['mais-cargos', 'mais-setores', 'mais-permissoes']
const botoes = () => BOTOES.filter((id) => screen.queryByTestId(id))

describe('cargos e setores em "Mais" (RF-169)', () => {
  it('não consulta as ações de permissões na entrada do app, só ao abrir "Mais"', async () => {
    const api = apiDasPermissoes()
    await abrirApp(api)
    await screen.findByText(/^Olá/)
    expect(quantos(api, ACOES_DE_PERMISSOES)).toBe(0)

    await fireEvent.press(screen.getByRole('tab', { name: 'Mais' }))
    expect(await screen.findByRole('header', { name: 'Administração' })).toBeOnTheScreen()
    expect(quantos(api, ACOES_DE_PERMISSOES)).toBe(1)
  })

  it.each([
    [['gerenciar_cargos'], ['mais-cargos']],
    [['gerenciar_setores'], ['mais-setores']],
    [['gerenciar_cargos', 'gerenciar_setores'], ['mais-cargos', 'mais-setores']],
    [['gerenciar_permissoes'], ['mais-permissoes']],
  ])('com as ações %j, mostra exatamente %j', async (acoes, esperados) => {
    const api = apiDasPermissoes(acoes)
    await abrirMais(api)
    await screen.findByRole('header', { name: 'Administração' })
    expect(botoes()).toEqual(esperados)
  })

  it.each([[[]], [['outra_coisa']]])('com as ações %j, a seção não existe', async (acoes) => {
    const api = apiDasPermissoes(acoes)
    await abrirMais(api)
    await waitFor(() => expect(quantos(api, ACOES_DE_PERMISSOES)).toBe(1))
    expect(screen.queryByRole('header', { name: 'Administração' })).toBeNull()
    expect(botoes()).toEqual([])
  })

  it('se a consulta falhar, os botões não aparecem e o resto de "Mais" continua', async () => {
    const api = apiDasPermissoes([], { [ACOES_DE_PERMISSOES]: erroDaApi(500, 'ERRO', 'falhou') })
    await abrirMais(api)
    await waitFor(() => expect(quantos(api, ACOES_DE_PERMISSOES)).toBe(1))
    expect(botoes()).toEqual([])
    expect(screen.getByRole('button', { name: 'Relatórios' })).toBeOnTheScreen()
  })

  it.each([
    ['mais-cargos', 'Cargos', 'cargos'],
    ['mais-setores', 'Setores', 'setores'],
  ] as const)('"%s" abre a tela e "Voltar" leva a "Mais"', async (botao, titulo, tipo) => {
    const api = apiDasPermissoes()
    await abrirMais(api)
    await fireEvent.press(await screen.findByTestId(botao))
    expect(await screen.findByRole('header', { name: titulo })).toBeOnTheScreen()
    await waitFor(() => expect(quantos(api, rotaDosItens(tipo))).toBe(1))

    await fireEvent.press(screen.getByTestId(`${tipo}-voltar`))
    expect(await screen.findByTestId('mais-sair')).toBeOnTheScreen()
  })

  it('refaz a consulta na volta ao primeiro plano e na volta da rede', async () => {
    const api = apiDasPermissoes()
    await abrirMais(api)
    await screen.findByTestId('mais-cargos')

    await act(async () => focusManager.setFocused(false))
    await act(async () => focusManager.setFocused(true))
    await waitFor(() => expect(quantos(api, ACOES_DE_PERMISSOES)).toBe(2))

    await act(async () => definirRede(false))
    await act(async () => definirRede(true))
    await waitFor(() => expect(quantos(api, ACOES_DE_PERMISSOES)).toBe(3))
  })

  it('um 403 numa escrita mostra a mensagem e reconsulta só as ações de permissões', async () => {
    const api = apiDasPermissoes(undefined, {
      [rotaDeCriarItem('cargos')]: erroDaApi(403, 'PERMISSION_DENIED', 'Sem permissão.'),
    })
    await abrirItens(api, 'cargos')
    await screen.findByText('Nenhum cargo.')
    const antes = {
      permissoes: quantos(api, ACOES_DE_PERMISSOES),
      acesso: quantos(api, ACOES_DE_ACESSO),
      cargos: quantos(api, rotaDosItens('cargos')),
    }

    await fireEvent.changeText(screen.getByLabelText('Novo cargo'), 'Tesoureiro')
    await fireEvent.press(screen.getByRole('button', { name: 'Criar' }))
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(quantos(api, ACOES_DE_PERMISSOES)).toBe(antes.permissoes + 1))
    expect(quantos(api, ACOES_DE_ACESSO)).toBe(antes.acesso)
    expect(quantos(api, rotaDosItens('cargos'))).toBe(antes.cargos)
  })

  it('um 403 na lista também reconsulta as ações de permissões', async () => {
    const api = apiDasPermissoes(undefined, {
      [rotaDosItens('setores')]: erroDaApi(403, 'PERMISSION_DENIED', 'Sem permissão.'),
    })
    await abrirItens(api, 'setores')
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(quantos(api, ACOES_DE_PERMISSOES)).toBe(2))
  })
})
