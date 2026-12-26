// A janela da confirmação não atravessa a sessão, e o que não é sensível nunca pede confirmação (ADR-027).
import { act, fireEvent, screen } from '@testing-library/react-native'
import { Alert, type AlertButton } from 'react-native'

import { erroDaApi, json, respostaDeLogin, semConteudo, sessaoAtual, type Responder } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirNivel, NIVEL, pedidosDeConfirmacao } from '@/test/protecaoFalsa'
import { definirRede } from '@/test/redeFalsa'
import {
  abrirMais,
  abrirUsuario,
  aparelho,
  apiDaAdministracao,
  idDoAparelho,
  idDoUsuario,
  listaDeAparelhos,
  listaDeUsuarios,
  quantos,
  rotaDaAcaoNoUsuario,
  rotaDasSessoes,
  rotaDeEncerrarSessao,
  rotaDeEncerrarTodas,
  SAIR_DO_APP,
  usuarioDoAdmin,
  USUARIOS,
} from '@/test/usuariosFalsos'

import { exigirConfirmacaoForte } from '@/seguranca/confirmacaoForte'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@/test/redeFalsa').netInfoFalso)

const ID = idDoUsuario(1)
const TORNAR_ADMIN = rotaDaAcaoNoUsuario(ID, 'tornar-admin')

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
const confirmarNoDialogo = (alerta: ReturnType<typeof espiarAlerta>) => {
  const botoes = alerta.mock.calls.at(-1)?.[2] as AlertButton[]
  return act(async () => botoes.find((botao) => botao.style === 'destructive')?.onPress?.())
}

function apiDoAdmin(extras: Record<string, Responder> = {}) {
  return apiDaAdministracao(['gerenciar_usuarios'], {
    [USUARIOS]: listaDeUsuarios(usuarioDoAdmin(1)),
    [rotaDasSessoes(ID)]: listaDeAparelhos(),
    [TORNAR_ADMIN]: erroDaApi(500, 'INTERNAL_ERROR'),
    [SAIR_DO_APP]: semConteudo,
    'POST /api/v1/acesso/app/sessao/': respostaDeLogin(),
    ...extras,
  })
}

async function tornarAdmin(alerta: ReturnType<typeof espiarAlerta>) {
  await fireEvent.press(await screen.findByRole('button', { name: 'Tornar admin' }))
  await confirmarNoDialogo(alerta)
}

async function abrirDiego(api: ReturnType<typeof apiDoAdmin>) {
  await abrirUsuario(api, ID)
  await screen.findByRole('header', { name: 'Diego Lima' })
}

describe('a janela não atravessa a sessão', () => {
  it('sair a apaga', async () => {
    const alerta = espiarAlerta()
    await abrirMais(apiDoAdmin())
    await act(async () => exigirConfirmacaoForte())
    expect(pedidosDeConfirmacao).toHaveLength(1)

    await fireEvent.press(screen.getByTestId('mais-sair'))
    await confirmarNoDialogo(alerta)
    await screen.findByLabelText('Nome de usuário ou e-mail')
    expect(pedidosDeConfirmacao).toHaveLength(1)

    await act(async () => exigirConfirmacaoForte())
    expect(pedidosDeConfirmacao).toHaveLength(2)
  })

  it('um 401 a apaga', async () => {
    const alerta = espiarAlerta()
    const api = apiDoAdmin()
    await abrirDiego(api)
    await tornarAdmin(alerta)
    expect(pedidosDeConfirmacao).toHaveLength(1)

    api.rotas[TORNAR_ADMIN] = erroDaApi(401, 'NOT_AUTHENTICATED')
    await tornarAdmin(alerta)
    await screen.findByText('Sua sessão terminou. Entre de novo.')
    expect(pedidosDeConfirmacao).toHaveLength(1)

    await act(async () => exigirConfirmacaoForte())
    expect(pedidosDeConfirmacao).toHaveLength(2)
  })
})

describe('o que não exige confirmação', () => {
  it('abrir o app, ler e navegar', async () => {
    definirNivel(NIVEL.NENHUM)
    const api = apiDoAdmin({ 'GET /api/v1/acesso/app/sessao/': sessaoAtual() })
    await abrirDiego(api)
    expect(pedidosDeConfirmacao).toHaveLength(0)
  })

  it('"Sair", mesmo sem bloqueio de tela', async () => {
    const alerta = espiarAlerta()
    definirNivel(NIVEL.NENHUM)
    const api = apiDoAdmin()
    await abrirMais(api)
    await fireEvent.press(screen.getByTestId('mais-sair'))
    await confirmarNoDialogo(alerta)
    await screen.findByLabelText('Nome de usuário ou e-mail')
    expect(quantos(api, SAIR_DO_APP)).toBe(1)
    expect(pedidosDeConfirmacao).toHaveLength(0)
  })

  async function meusAparelhos(extras: Record<string, Responder>) {
    definirNivel(NIVEL.NENHUM)
    const api = apiDaAdministracao([], {
      [rotaDasSessoes()]: listaDeAparelhos(aparelho(1, { atual: true }), aparelho(2)),
      ...extras,
    })
    await abrirMais(api)
    await fireEvent.press(screen.getByRole('button', { name: 'Meus aparelhos' }))
    await screen.findByText('Aparelho 2 · Android')
    return api
  }

  it('encerrar uma sessão própria, mesmo sem bloqueio de tela', async () => {
    const alerta = espiarAlerta()
    const rota = rotaDeEncerrarSessao(idDoAparelho(2))
    const api = await meusAparelhos({ [rota]: semConteudo })
    await fireEvent.press(screen.getByTestId(`aparelho-encerrar-${idDoAparelho(2)}`))
    await confirmarNoDialogo(alerta)
    expect(quantos(api, rota)).toBe(1)
    expect(pedidosDeConfirmacao).toHaveLength(0)
  })

  it('sair de todos os próprios aparelhos, mesmo sem bloqueio de tela', async () => {
    const alerta = espiarAlerta()
    const rota = rotaDeEncerrarTodas()
    const api = await meusAparelhos({ [rota]: () => json(200, { encerradas: 2 }) })
    await fireEvent.press(screen.getByRole('button', { name: 'Sair de todos os aparelhos' }))
    await confirmarNoDialogo(alerta)
    await screen.findByLabelText('Nome de usuário ou e-mail')
    expect(quantos(api, rota)).toBe(1)
    expect(pedidosDeConfirmacao).toHaveLength(0)
  })

  it('confirmar não grava nada no aparelho nem escreve no console', async () => {
    const alerta = espiarAlerta()
    const console_ = (['log', 'info', 'warn', 'error', 'debug'] as const).map((nivel) =>
      jest.spyOn(console, nivel),
    )
    const api = apiDoAdmin()
    await abrirDiego(api)
    const antes = [...guardado.entries()]
    await tornarAdmin(alerta)
    expect(pedidosDeConfirmacao).toHaveLength(1)
    expect([...guardado.entries()]).toEqual(antes)
    for (const espiao of console_) expect(espiao).not.toHaveBeenCalled()
  })
})
