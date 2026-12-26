import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { AppState, Platform, type AppStateStatus } from 'react-native'

import * as google from '@/sessao/google'
import {
  apiFalsa,
  erroDaApi,
  json,
  respostaDeLogin,
  semConteudo,
  sessaoAtual,
  type Responder,
} from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'
import {
  definirNotificacoes,
  limparNotificacoes,
  sistemaFalso,
  trocarToken,
} from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const versaoOriginal = Platform.Version
const googleFalso = google as jest.Mocked<typeof google>
const REGISTRO = 'POST /api/v1/notificacoes/aparelhos/'
const ouvintesDePlano = new Set<(estado: AppStateStatus) => void>()

function api() {
  return apiFalsa({
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
  })
}

function androidNaVersao(versao: number) {
  Object.defineProperty(Platform, 'Version', { value: versao, configurable: true })
}

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  ouvintesDePlano.clear()
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_tipo, ouvinte) => {
    ouvintesDePlano.add(ouvinte as (estado: AppStateStatus) => void)
    return { remove: () => ouvintesDePlano.delete(ouvinte as (estado: AppStateStatus) => void) }
  })
})

async function voltarAoPrimeiroPlano() {
  await act(async () => {
    for (const ouvinte of ouvintesDePlano) ouvinte('background')
    for (const ouvinte of ouvintesDePlano) ouvinte('active')
  })
}

// Dentro da sessão guardada, com as rotas que o registro usa.
function apiDentro(extras: Record<string, Responder> = {}) {
  return apiFalsa({
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
    'GET /api/v1/acesso/app/sessao/': sessaoAtual(),
    'DELETE /api/v1/acesso/app/sessao/': semConteudo,
    'GET /api/v1/notificacoes/resumo/': () => json(200, { nao_lidas: 0, mais_recente_id: null }),
    [REGISTRO]: semConteudo,
    ...extras,
  })
}

function registros(api: ReturnType<typeof apiFalsa>) {
  return api.pedidos.filter((pedido) => pedido.rota === REGISTRO)
}

async function abrirDentro(api: ReturnType<typeof apiFalsa>) {
  guardado.set('cm.token', 'cma_guardado')
  await abrirApp(api)
  await screen.findByText(/^Olá/)
}

afterEach(() => {
  Object.defineProperty(Platform, 'Version', { value: versaoOriginal, configurable: true })
  jest.restoreAllMocks()
})

describe('canais e comportamento das notificações ao abrir o app', () => {
  it('no Android 12 ou anterior, cria os dois canais ao abrir, sem pedir a permissão', async () => {
    androidNaVersao(31)
    await abrirApp(api())
    expect(await screen.findByLabelText('Nome de usuário ou e-mail')).toBeOnTheScreen()
    await waitFor(() => expect(sistemaFalso.criarCanais).toHaveBeenCalledTimes(1))
    expect(sistemaFalso.pedirPermissao).not.toHaveBeenCalled()
  })

  it('no Android 13 ou mais, com a permissão já concedida, cria os canais ao abrir', async () => {
    androidNaVersao(34)
    definirNotificacoes({ permissao: 'concedida' })
    await abrirApp(api())
    await waitFor(() => expect(sistemaFalso.criarCanais).toHaveBeenCalledTimes(1))
    expect(sistemaFalso.pedirPermissao).not.toHaveBeenCalled()
  })

  it('no Android 13 ou mais, sem a permissão, não cria os canais ao abrir nem pede a permissão', async () => {
    androidNaVersao(34)
    await abrirApp(api())
    expect(await screen.findByLabelText('Nome de usuário ou e-mail')).toBeOnTheScreen()
    await waitFor(() => expect(sistemaFalso.estadoDaPermissao).toHaveBeenCalled())
    expect(sistemaFalso.criarCanais).not.toHaveBeenCalled()
    expect(sistemaFalso.pedirPermissao).not.toHaveBeenCalled()
  })

  it('ao abrir, liga o comportamento de não mostrar aviso do sistema com o app aberto', async () => {
    await abrirApp(api())
    await waitFor(() => expect(sistemaFalso.naoMostrarComAppAberto).toHaveBeenCalledTimes(1))
  })

  it('ao abrir, lê o toque que abriu o app fechado', async () => {
    await abrirApp(api())
    await waitFor(() => expect(sistemaFalso.ultimoToque).toHaveBeenCalledTimes(1))
  })
})

describe('permissão de notificação e registro do aparelho', () => {
  beforeEach(() => androidNaVersao(34))

  it('sem a permissão decidida, o Início mostra o cartão; "Agora não" o esconde sem gravar', async () => {
    const api = apiDentro()
    await abrirDentro(api)
    expect(await screen.findByText('Ative as notificações')).toBeOnTheScreen()
    expect(screen.getByText('Saiba na hora quando algo pede a sua ação.')).toBeOnTheScreen()
    const gravadoAntes = [...guardado.entries()]
    const pedidosAntes = api.pedidos.length
    await fireEvent.press(screen.getByRole('button', { name: 'Agora não' }))
    expect(screen.queryByText('Ative as notificações')).toBeNull()
    expect([...guardado.entries()]).toEqual(gravadoAntes)
    expect(api.pedidos).toHaveLength(pedidosAntes)
    expect(sistemaFalso.pedirPermissao).not.toHaveBeenCalled()
  })

  it('"Ativar" pede a permissão; concedida, registra o token com a plataforma e o cartão some', async () => {
    const api = apiDentro()
    await abrirDentro(api)
    await fireEvent.press(await screen.findByRole('button', { name: 'Ativar' }))
    await waitFor(() => expect(registros(api)).toHaveLength(1))
    expect(sistemaFalso.pedirPermissao).toHaveBeenCalledTimes(1)
    expect(registros(api)[0]?.corpo).toEqual({ token_de_push: 'token-de-push-falso', plataforma: 'ANDROID' })
    expect(registros(api)[0]?.autorizacao).toBe('Bearer cma_guardado')
    expect(screen.queryByText('Ative as notificações')).toBeNull()
  })

  it('recusada pelo cartão, o cartão some e nada é registrado', async () => {
    definirNotificacoes({ respostaDoPedido: 'recusada' })
    const api = apiDentro()
    await abrirDentro(api)
    await fireEvent.press(await screen.findByRole('button', { name: 'Ativar' }))
    await waitFor(() => expect(screen.queryByText('Ative as notificações')).toBeNull())
    expect(registros(api)).toHaveLength(0)
  })

  it('concedida, registra ao abrir com a sessão guardada, só depois de a API confirmar', async () => {
    definirNotificacoes({ permissao: 'concedida' })
    const api = apiDentro()
    await abrirDentro(api)
    await waitFor(() => expect(registros(api)).toHaveLength(1))
    const rotas = api.pedidos.map((pedido) => pedido.rota)
    expect(rotas.indexOf('GET /api/v1/acesso/app/sessao/')).toBeLessThan(rotas.indexOf(REGISTRO))
    expect(screen.queryByText('Ative as notificações')).toBeNull()
  })

  it('com a permissão concedida, registra ao entrar por senha', async () => {
    definirNotificacoes({ permissao: 'concedida' })
    const api = apiDentro({ 'POST /api/v1/acesso/app/sessao/': respostaDeLogin() })
    await abrirApp(api)
    await fireEvent.changeText(await screen.findByLabelText('Nome de usuário ou e-mail'), 'ana')
    await fireEvent.changeText(screen.getByLabelText('Senha'), 'senha-secreta')
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }))
    await waitFor(() => expect(registros(api)).toHaveLength(1))
    expect(registros(api)[0]?.autorizacao).toBe('Bearer cma_token_novo')
  })

  it('com a permissão concedida, registra ao entrar pelo Google', async () => {
    definirNotificacoes({ permissao: 'concedida' })
    googleFalso.disponivel.mockResolvedValue(true)
    googleFalso.desfazer.mockResolvedValue(undefined)
    googleFalso.entrar.mockResolvedValue({ tipo: 'credencial', credencial: 'credencial-do-google' })
    const api = apiDentro({
      'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: 'web-client-id.apps' }),
      'POST /api/v1/acesso/app/sessao/google/': respostaDeLogin(),
    })
    await abrirApp(api)
    await fireEvent.press(await screen.findByRole('button', { name: 'Entrar com o Google' }))
    await waitFor(() => expect(registros(api)).toHaveLength(1))
  })

  it('o mesmo token não é registrado duas vezes na sessão; o trocado pelo sistema é', async () => {
    definirNotificacoes({ permissao: 'concedida' })
    const api = apiDentro()
    await abrirDentro(api)
    await waitFor(() => expect(registros(api)).toHaveLength(1))
    await voltarAoPrimeiroPlano()
    await waitFor(() => expect(api.pedidos.filter((p) => p.rota.endsWith('/sessao/')).length).toBe(2))
    expect(registros(api)).toHaveLength(1)
    await act(async () => trocarToken('token-trocado'))
    await waitFor(() => expect(registros(api)).toHaveLength(2))
    expect(registros(api)[1]?.corpo).toEqual({ token_de_push: 'token-trocado', plataforma: 'ANDROID' })
  })

  it('ao voltar do segundo plano com a permissão recém-concedida, cria os canais e registra', async () => {
    const api = apiDentro()
    await abrirDentro(api)
    await screen.findByText('Ative as notificações')
    expect(registros(api)).toHaveLength(0)
    definirNotificacoes({ permissao: 'concedida' })
    await voltarAoPrimeiroPlano()
    await waitFor(() => expect(registros(api)).toHaveLength(1))
    expect(sistemaFalso.criarCanais).toHaveBeenCalled()
    expect(screen.queryByText('Ative as notificações')).toBeNull()
  })

  it.each([
    ['da API', erroDaApi(500, 'ERRO_INTERNO')],
    ['de rede', () => Promise.reject(new TypeError('Network request failed'))],
  ])('a falha %s no registro não mostra texto e é repetida na volta ao primeiro plano', async (_t, falha) => {
    definirNotificacoes({ permissao: 'concedida' })
    let falhar = true
    const api = apiDentro({ [REGISTRO]: () => (falhar ? falha() : semConteudo()) })
    await abrirDentro(api)
    await waitFor(() => expect(registros(api)).toHaveLength(1))
    expect(screen.queryByText(/Algo deu errado|Não foi possível/)).toBeNull()
    falhar = false
    await voltarAoPrimeiroPlano()
    await waitFor(() => expect(registros(api)).toHaveLength(2))
  })

  it('no Android anterior ao 13, o cartão não aparece e o registro é direto', async () => {
    androidNaVersao(31)
    definirNotificacoes({ permissao: 'concedida' })
    const api = apiDentro()
    await abrirDentro(api)
    await waitFor(() => expect(registros(api)).toHaveLength(1))
    expect(screen.queryByText('Ative as notificações')).toBeNull()
  })

  it('no Android anterior ao 13, com as notificações bloqueadas no sistema, nada é registrado', async () => {
    androidNaVersao(31)
    definirNotificacoes({ permissao: 'bloqueada' })
    const api = apiDentro()
    await abrirDentro(api)
    await waitFor(() => expect(sistemaFalso.estadoDaPermissao).toHaveBeenCalled())
    expect(screen.queryByText('Ative as notificações')).toBeNull()
    expect(registros(api)).toHaveLength(0)
  })

  it('a permissão nunca é pedida ao abrir ou ao voltar do segundo plano sem um toque', async () => {
    const api = apiDentro()
    await abrirDentro(api)
    await voltarAoPrimeiroPlano()
    await screen.findByText('Ative as notificações')
    expect(sistemaFalso.pedirPermissao).not.toHaveBeenCalled()
  })

  it('sem o push no build, o cartão não aparece e nada é pedido nem registrado', async () => {
    definirNotificacoes({ disponivel: false })
    const api = apiDentro()
    await abrirDentro(api)
    await waitFor(() => expect(api.pedidos.some((p) => p.rota.endsWith('/resumo/'))).toBe(true))
    expect(screen.queryByText('Ative as notificações')).toBeNull()
    expect(registros(api)).toHaveLength(0)
    expect(sistemaFalso.obterToken).not.toHaveBeenCalled()
  })
})
