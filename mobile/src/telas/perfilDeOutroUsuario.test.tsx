import { focusManager } from '@tanstack/react-query'
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { cobrancaDoPerfil, MEU_ACESSO, PERFIL } from '@/test/painelFalso'
import { definirRede } from '@/test/redeFalsa'
import {
  abrirAvisoDoPerfil,
  abrirMais,
  ACOES_DE_ACESSO,
  apiDaAdministracao,
  idDoUsuario,
  listaDeUsuarios,
  perfilDeOutro,
  quantos,
  rotaDasCobrancasDe,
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
const PERFIL_DELE = rotaDoPerfilDe(ID)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirRede(true)
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
  focusManager.setFocused(undefined)
})

async function abrirOAviso(extras: Parameters<typeof apiDaAdministracao>[1] = {}) {
  const api = apiDaAdministracao(['gerenciar_usuarios'], {
    [USUARIOS]: listaDeUsuarios(usuarioDoAdmin(1)),
    [PERFIL_DELE]: perfilDeOutro(),
    [rotaDasCobrancasDe(ID)]: () => json(200, { itens: [cobrancaDoPerfil(2)], tem_mais: false }),
    ...extras,
  })
  await abrirAvisoDoPerfil(api, ID)
  return api
}

async function confirmar(extras: Parameters<typeof apiDaAdministracao>[1] = {}) {
  const api = await abrirOAviso(extras)
  await fireEvent.press(screen.getByRole('button', { name: 'Ver perfil' }))
  return api
}

const doPerfil = (api: Awaited<ReturnType<typeof abrirOAviso>>) =>
  api.pedidos.filter((pedido) => pedido.rota.startsWith('GET /api/v1/relatorios/perfil/'))

describe('o aviso antes da consulta (RF-101, RN-008)', () => {
  it('nenhuma rota do perfil é chamada antes da confirmação', async () => {
    const api = await abrirOAviso()
    expect(screen.getByRole('button', { name: 'Ver perfil' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeOnTheScreen()
    expect(doPerfil(api)).toEqual([])
  })

  it('"Cancelar" volta ao usuário sem pedido', async () => {
    const api = await abrirOAviso()
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }))
    expect(await screen.findByTestId('usuario-ver-perfil')).toBeOnTheScreen()
    expect(screen.queryByText('Esta consulta fica registrada na auditoria.')).toBeNull()
    expect(doPerfil(api)).toEqual([])
  })
})

describe('o perfil de outro usuário (RF-142)', () => {
  it('mostra cadastro, pagamentos e eventos da pessoa, com um pedido e sem "Meu acesso"', async () => {
    const api = await confirmar()

    expect(await screen.findByText('Mensalidade 1')).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'Diego Lima' })).toBeOnTheScreen()
    expect(screen.getByText('diego')).toBeOnTheScreen()
    expect(screen.getByText('diego@example.org')).toBeOnTheScreen()
    expect(screen.getByText('11911112222')).toBeOnTheScreen()
    expect(screen.getByText('Cargo: Tesouraria')).toBeOnTheScreen()
    expect(screen.getByText('Evento 1')).toBeOnTheScreen()
    expect(screen.queryByText('Meu acesso')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Trocar telefone' })).toBeNull()
    expect(quantos(api, PERFIL_DELE)).toBe(1)
    expect(quantos(api, PERFIL)).toBe(0)
    expect(quantos(api, MEU_ACESSO)).toBe(0)
  })

  it('"Carregar mais" pede a página seguinte da mesma pessoa', async () => {
    const api = await confirmar()
    await fireEvent.press(await screen.findByRole('button', { name: 'Carregar mais cobranças' }))

    expect(await screen.findByText('Mensalidade 2')).toBeOnTheScreen()
    expect(quantos(api, rotaDasCobrancasDe(ID))).toBe(1)
    expect(quantos(api, PERFIL_DELE)).toBe(1)
  })

  it('voltar ao primeiro plano e recuperar a rede não repetem a consulta', async () => {
    const api = await confirmar()
    await screen.findByText('Mensalidade 1')

    await act(async () => focusManager.setFocused(false))
    await act(async () => focusManager.setFocused(true))
    await act(async () => definirRede(false))
    await act(async () => definirRede(true))

    expect(screen.getByText('Mensalidade 1')).toBeOnTheScreen()
    expect(quantos(api, PERFIL_DELE)).toBe(1)
    expect(screen.getByTestId('perfil-de-outro-rolagem').props.refreshControl).toBeUndefined()
  })

  it('ao abrir de novo, o aviso volta e nada é pedido sozinho', async () => {
    const api = await confirmar()
    await screen.findByText('Mensalidade 1')

    await fireEvent.press(screen.getByTestId('perfil-de-outro-voltar'))
    await fireEvent.press(await screen.findByTestId('usuario-ver-perfil'))

    expect(await screen.findByText('Esta consulta fica registrada na auditoria.')).toBeOnTheScreen()
    expect(screen.queryByText('Mensalidade 1')).toBeNull()
    expect(quantos(api, PERFIL_DELE)).toBe(1)
  })

  it('a falha mostra o erro e só "Tentar de novo" repete', async () => {
    const api = await confirmar({ [PERFIL_DELE]: erroDaApi(500, 'FALHA_DE_TESTE', 'Falhou aqui.') })
    expect(await screen.findByText('Falhou aqui.')).toBeOnTheScreen()
    expect(quantos(api, PERFIL_DELE)).toBe(1)

    api.rotas[PERFIL_DELE] = perfilDeOutro()
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('Mensalidade 1')).toBeOnTheScreen()
    expect(quantos(api, PERFIL_DELE)).toBe(2)
  })

  it('um 403 mostra a mensagem e reconsulta as ações', async () => {
    const api = apiDaAdministracao(['gerenciar_usuarios'], {
      [USUARIOS]: listaDeUsuarios(usuarioDoAdmin(1)),
      [PERFIL_DELE]: erroDaApi(403, 'PERMISSION_DENIED', 'Sem permissão.'),
    })
    // Pelo caminho de "Mais", que continua montado e consulta as ações.
    await abrirMais(api)
    await fireEvent.press(await screen.findByTestId('mais-usuarios'))
    await fireEvent.press(await screen.findByTestId(`usuario-${ID}`))
    await fireEvent.press(await screen.findByTestId('usuario-ver-perfil'))
    const antes = quantos(api, ACOES_DE_ACESSO)
    await fireEvent.press(await screen.findByRole('button', { name: 'Ver perfil' }))

    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(quantos(api, ACOES_DE_ACESSO)).toBe(antes + 1))
    expect(quantos(api, PERFIL_DELE)).toBe(1)
  })
})
