import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { erroDaApi, json, semConteudo } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'
import {
  abrirUsuario,
  aparelho,
  apiDaAdministracao,
  idDoAparelho,
  idDoUsuario,
  listaDeAparelhos,
  listaDeUsuarios,
  quantos,
  rotaDasSessoes,
  rotaDeEncerrarSessao,
  rotaDeEncerrarTodas,
  SAIR_DO_APP,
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
const SESSOES = rotaDasSessoes(ID)
const TODAS = rotaDeEncerrarTodas(ID)
const SESSAO_TERMINOU = 'Sua sessão terminou. Entre de novo.'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirRede(true)
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const espiarAlerta = () => jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
type Alerta = ReturnType<typeof espiarAlerta>

const confirmarNoDialogo = (alerta: Alerta) =>
  act(async () => alerta.mock.calls.at(-1)?.[2]?.[1]?.onPress?.())

async function abrir(extras: Parameters<typeof apiDaAdministracao>[1] = {}) {
  const api = apiDaAdministracao(['gerenciar_usuarios'], {
    [USUARIOS]: listaDeUsuarios(usuarioDoAdmin(1)),
    [SESSOES]: listaDeAparelhos(aparelho(1), aparelho(2, { plataforma: 'IOS' })),
    ...extras,
  })
  await abrirUsuario(api, ID)
  await screen.findByRole('header', { name: 'Aparelhos' })
  return api
}

describe('aparelhos de um usuário (RF-152)', () => {
  it('lista modelo, plataforma, entrada e último uso, sem marcar aparelho de outra pessoa', async () => {
    await abrir()
    expect(await screen.findByText('Aparelho 1 · Android')).toBeOnTheScreen()
    expect(screen.getByText('Aparelho 2 · iOS')).toBeOnTheScreen()
    expect(screen.getAllByText('Entrou em 10/12/2026 08:15')).toHaveLength(2)
    expect(screen.getAllByText('Último uso em 12/12/2026 19:40')).toHaveLength(2)
    expect(screen.queryByText('Este aparelho')).toBeNull()
    expect(screen.getAllByRole('button', { name: 'Encerrar' })).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Encerrar todas' })).toBeOnTheScreen()
  })

  it('sem sessão ativa, mostra o texto e nenhum botão de encerrar', async () => {
    await abrir({ [SESSOES]: listaDeAparelhos() })
    expect(await screen.findByText('Nenhum aparelho com sessão ativa.')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Encerrar todas' })).toBeNull()
  })

  it('encerra um só depois da confirmação e recarrega a lista', async () => {
    const alerta = espiarAlerta()
    const rota = rotaDeEncerrarSessao(idDoAparelho(1), ID)
    const api = await abrir({ [rota]: semConteudo })
    await screen.findByText('Aparelho 1 · Android')

    await fireEvent.press(screen.getByTestId(`aparelho-encerrar-${idDoAparelho(1)}`))
    const [titulo, mensagem, botoes] = alerta.mock.calls[0] ?? []
    expect(titulo).toBe('Encerrar')
    expect(mensagem).toBe('O aparelho precisará entrar de novo.')
    expect(botoes?.map((botao) => botao.text)).toEqual(['Cancelar', 'Encerrar'])
    await act(async () => botoes?.[0]?.onPress?.())
    expect(quantos(api, rota)).toBe(0)

    api.rotas[SESSOES] = listaDeAparelhos(aparelho(2))
    await confirmarNoDialogo(alerta)
    await waitFor(() => expect(screen.queryByText('Aparelho 1 · Android')).toBeNull())
    expect(quantos(api, rota)).toBe(1)
    expect(quantos(api, SAIR_DO_APP)).toBe(0)
    expect(guardado.get('cm.token')).toBe('cma_guardado')
  })

  it('encerra todas as de outra pessoa sem sair do app', async () => {
    const alerta = espiarAlerta()
    const api = await abrir({ [TODAS]: () => json(200, { encerradas: 2 }) })
    await screen.findByText('Aparelho 1 · Android')

    await fireEvent.press(screen.getByRole('button', { name: 'Encerrar todas' }))
    const [titulo, mensagem] = alerta.mock.calls[0] ?? []
    expect(titulo).toBe('Encerrar todas')
    expect(mensagem).toBe('Todos os aparelhos de Diego Lima precisarão entrar de novo.')
    api.rotas[SESSOES] = listaDeAparelhos()
    await confirmarNoDialogo(alerta)

    expect(await screen.findByText('Nenhum aparelho com sessão ativa.')).toBeOnTheScreen()
    expect(quantos(api, TODAS)).toBe(1)
    expect(guardado.get('cm.token')).toBe('cma_guardado')
  })

  it('a recusa da API mostra a mensagem dela', async () => {
    const alerta = espiarAlerta()
    const rota = rotaDeEncerrarSessao(idDoAparelho(1), ID)
    await abrir({ [rota]: erroDaApi(409, 'SESSAO_JA_ENCERRADA', 'Essa sessão já acabou.') })
    await screen.findByText('Aparelho 1 · Android')
    await fireEvent.press(screen.getByTestId(`aparelho-encerrar-${idDoAparelho(1)}`))
    await confirmarNoDialogo(alerta)
    expect(await screen.findByText('Essa sessão já acabou.')).toBeOnTheScreen()
  })
})

// O admin vendo a si mesmo: a API marca a sessão atual, e o app não compara IDs.
describe('o admin encerra a própria sessão', () => {
  const propria = () => listaDeAparelhos(aparelho(1, { atual: true }), aparelho(2))

  it('"Encerrar" na atual sai como o botão "Sair"', async () => {
    const alerta = espiarAlerta()
    const api = await abrir({ [SESSOES]: propria(), [SAIR_DO_APP]: semConteudo })
    await screen.findByText('Este aparelho')

    await fireEvent.press(screen.getByTestId(`aparelho-encerrar-${idDoAparelho(1)}`))
    expect(alerta.mock.calls[0]?.[1]).toBe('Você precisará entrar de novo neste aparelho.')
    await confirmarNoDialogo(alerta)

    expect(await screen.findByLabelText('Nome de usuário ou e-mail')).toBeOnTheScreen()
    expect(quantos(api, SAIR_DO_APP)).toBe(1)
    expect(quantos(api, rotaDeEncerrarSessao(idDoAparelho(1), ID))).toBe(0)
    expect(guardado.has('cm.token')).toBe(false)
    expect(screen.queryByText(SESSAO_TERMINOU)).toBeNull()
  })

  it('"Encerrar todas" com a atual na lista volta à entrada sem novo pedido', async () => {
    const alerta = espiarAlerta()
    const api = await abrir({ [SESSOES]: propria(), [TODAS]: () => json(200, { encerradas: 2 }) })
    await screen.findByText('Este aparelho')

    await fireEvent.press(screen.getByRole('button', { name: 'Encerrar todas' }))
    await confirmarNoDialogo(alerta)

    expect(await screen.findByLabelText('Nome de usuário ou e-mail')).toBeOnTheScreen()
    expect(guardado.has('cm.token')).toBe(false)
    expect(screen.queryByText(SESSAO_TERMINOU)).toBeNull()
    const depois = api.pedidos.slice(api.pedidos.findIndex((pedido) => pedido.rota === TODAS) + 1)
    expect(depois.filter((pedido) => pedido.autorizacao !== null)).toEqual([])
    expect(quantos(api, SAIR_DO_APP)).toBe(0)
  })
})
