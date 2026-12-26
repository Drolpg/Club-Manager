import { MutationCache, QueryCache, type Mutation, type Query } from '@tanstack/react-query'
import { fireEvent, screen } from '@testing-library/react-native'

import {
  cadastrar,
  consultarConvite,
  recuperarSenha,
  redefinirSenha,
  reenviarVerificacao,
  verificar,
} from '@/acesso/chamadas'
import { criarClientes } from '@/api/cliente'

import { apiFalsa, json, respostaDeLogin, semConteudo, USUARIO_A, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { armazenamentoSeguroFalso, guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { googleFalso } from '@/test/googleFalso'
import { marcaDoClube } from '@/test/marcaFalsa'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('expo-device', () => ({ modelName: 'Pixel 8' }))
jest.mock('expo-crypto', () => ({ randomUUID: () => '0190a0b0-0000-4000-8000-0000000000d4' }))

// As rotas abertas que esta área usa: nenhuma leva o cabeçalho de autorização (ADR-023).
const ROTAS_ABERTAS = [
  'POST /api/v1/acesso/app/convites/consultar/',
  'POST /api/v1/acesso/app/cadastros/',
  'POST /api/v1/acesso/app/cadastros/google/',
  'POST /api/v1/acesso/app/verificacoes/',
  'POST /api/v1/acesso/app/verificacoes/reenviar/',
  'POST /api/v1/acesso/app/senhas/recuperar/',
  'POST /api/v1/acesso/app/senhas/redefinir/',
]
const SEGREDOS =
  /convite-segredo|verifica-segredo|redefine-segredo|senha-do-cadastro|senha-nova-segredo|credencial-google/
// Um token de acesso guardado fora da sessão: a saída que a API ainda não confirmou.
const TOKEN_PENDENTE = 'cma_pendente'

function rotas(extra: Record<string, Responder> = {}) {
  return {
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: 'web-client-id.apps' }),
    'POST /api/v1/acesso/app/convites/consultar/': semConteudo,
    'POST /api/v1/acesso/app/cadastros/': () => json(201, { situacao: 'AGUARDANDO_VERIFICACAO' }),
    'POST /api/v1/acesso/app/verificacoes/': semConteudo,
    'POST /api/v1/acesso/app/verificacoes/reenviar/': semConteudo,
    'POST /api/v1/acesso/app/senhas/recuperar/': semConteudo,
    'POST /api/v1/acesso/app/senhas/redefinir/': semConteudo,
    'POST /api/v1/notificacoes/aparelhos/': semConteudo,
    'GET /api/v1/notificacoes/resumo/': () => json(200, { nao_lidas: 0 }),
    ...extra,
  }
}

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  jest.clearAllMocks()
  googleFalso.disponivel.mockResolvedValue(true)
  googleFalso.desfazer.mockResolvedValue(undefined)
  // A saída pendente fica guardada: o pedido que a repetiria não tem resposta (sem rede).
  guardado.set('cm.encerramento', TOKEN_PENDENTE)
})

afterEach(() => {
  jest.restoreAllMocks()
})

// Espiões nas fronteiras por onde um segredo vazaria: cache de consultas e de mutações, log, armazenamento
// do aparelho, endereço dos pedidos e rota da tela.
function espiar() {
  const consultas: Query[] = []
  const mutacoes: Mutation<unknown, unknown, unknown, unknown>[] = []
  const construirConsulta = QueryCache.prototype.build
  jest.spyOn(QueryCache.prototype, 'build').mockImplementation(function (this: QueryCache, ...args) {
    const consulta = construirConsulta.apply(this, args)
    consultas.push(consulta as Query)
    return consulta
  })
  const construirMutacao = MutationCache.prototype.build
  jest.spyOn(MutationCache.prototype, 'build').mockImplementation(function (this: MutationCache, ...args) {
    const mutacao = construirMutacao.apply(this, args)
    mutacoes.push(mutacao as Mutation<unknown, unknown, unknown, unknown>)
    return mutacao
  })
  const consoles = (['log', 'info', 'warn', 'error', 'debug'] as const).map((metodo) =>
    jest.spyOn(console, metodo),
  )
  const rotasDaTela: string[] = []
  let tela: Awaited<ReturnType<typeof abrirApp>> | null = null
  return {
    abrir: async (api: ReturnType<typeof apiFalsa>) => {
      tela = await abrirApp(api)
    },
    anotarRota: () => rotasDaTela.push(tela?.getPathnameWithParams() ?? ''),
    conferir(api: ReturnType<typeof apiFalsa>) {
      const cache = consultas.map((consulta) => [consulta.queryKey, consulta.state.data])
      expect(JSON.stringify(cache)).not.toMatch(SEGREDOS)
      const variaveis = mutacoes.map((mutacao) => [mutacao.options.mutationKey, mutacao.state.variables])
      expect(JSON.stringify(variaveis)).not.toMatch(SEGREDOS)
      expect(JSON.stringify(consoles.flatMap((espiao) => espiao.mock.calls))).not.toMatch(SEGREDOS)
      const gravados = armazenamentoSeguroFalso.setItemAsync.mock.calls
      expect(JSON.stringify(gravados)).not.toMatch(SEGREDOS)
      expect(JSON.stringify([...guardado.entries()])).not.toMatch(SEGREDOS)
      const enderecos = api.fetch.mock.calls.map(([pedido]) => (pedido as Request).url)
      expect(enderecos.join(' ')).not.toMatch(SEGREDOS)
      expect(rotasDaTela.every((rota) => rota.startsWith('/'))).toBe(true)
      expect(rotasDaTela.join(' ')).not.toMatch(SEGREDOS)
      const abertos = api.pedidos.filter((pedido) => ROTAS_ABERTAS.includes(pedido.rota))
      expect(abertos.length).toBeGreaterThan(0)
      for (const pedido of abertos) expect(pedido.autorizacao).toBeNull()
      expect(JSON.stringify(abertos)).not.toContain(TOKEN_PENDENTE)
    },
  }
}

async function colar(link: string, espiao: ReturnType<typeof espiar>) {
  await fireEvent.changeText(await screen.findByLabelText('Link'), link)
  espiao.anotarRota()
  await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }))
}

describe('segurança do acesso pelo app', () => {
  it('cadastro, verificação e redefinição não deixam token do link nem senha fora da tela', async () => {
    const espiao = espiar()
    const api = apiFalsa(rotas())
    await espiao.abrir(api)
    await fireEvent.press(await screen.findByRole('button', { name: 'Tenho um convite ou um link' }))
    await colar('Use: https://clube.exemplo.org/convite/convite-segredo.', espiao)
    await fireEvent.changeText(await screen.findByLabelText('Nome'), 'Carla Convidada')
    espiao.anotarRota()
    await fireEvent.changeText(screen.getByLabelText('Nome de usuário'), 'carla')
    await fireEvent.changeText(screen.getByLabelText('Telefone'), '11988887777')
    await fireEvent.changeText(screen.getByLabelText('E-mail'), 'carla@example.org')
    await fireEvent.changeText(screen.getByLabelText('Senha'), 'senha-do-cadastro-1')
    await fireEvent.press(screen.getByRole('button', { name: 'Cadastrar' }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Reenviar o link' }))
    espiao.anotarRota()
    await fireEvent.press(screen.getByRole('button', { name: 'Colar o link de verificação' }))
    await colar('https://clube.exemplo.org/verificar/verifica-segredo', espiao)
    await fireEvent.press(await screen.findByRole('button', { name: 'Entrar' }))
    espiao.anotarRota()
    await fireEvent.press(await screen.findByRole('button', { name: 'Esqueci a senha' }))
    await fireEvent.changeText(await screen.findByLabelText('E-mail'), 'carla@example.org')
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar instruções' }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Colar o link recebido' }))
    await colar('https://clube.exemplo.org/redefinir-senha/redefine-segredo', espiao)
    await fireEvent.changeText(await screen.findByLabelText('Nova senha'), 'senha-nova-segredo-2')
    espiao.anotarRota()
    await fireEvent.press(screen.getByRole('button', { name: 'Trocar a senha' }))
    const trocada = 'Senha trocada. As sessões abertas foram encerradas.'
    expect(await screen.findByText(trocada)).toBeOnTheScreen()
    espiao.anotarRota()
    espiao.conferir(api)
    // Nada novo no aparelho: só a instalação e a saída que já estava pendente.
    expect([...guardado.keys()].sort()).toEqual(['cm.encerramento', 'cm.instalacao'])
  })

  it('o cadastro pelo Google guarda só o token de acesso, sem a credencial nem o token do link', async () => {
    googleFalso.entrar.mockResolvedValue({ tipo: 'credencial', credencial: 'credencial-google-1' })
    const espiao = espiar()
    const novo = { ...USUARIO_A, nome: 'Carla Convidada', nome_de_usuario: 'carla' }
    const api = apiFalsa(
      rotas({ 'POST /api/v1/acesso/app/cadastros/google/': respostaDeLogin(novo, 'cma_token_novo') }),
    )
    await espiao.abrir(api)
    await fireEvent.press(await screen.findByRole('button', { name: 'Tenho um convite ou um link' }))
    await colar('https://clube.exemplo.org/convite/convite-segredo-google', espiao)
    await fireEvent.press(await screen.findByRole('button', { name: 'Continuar com o Google' }))
    await fireEvent.changeText(await screen.findByLabelText('Nome'), 'Carla Convidada')
    await fireEvent.changeText(screen.getByLabelText('Nome de usuário'), 'carla')
    await fireEvent.changeText(screen.getByLabelText('Telefone'), '11988887777')
    await fireEvent.changeText(screen.getByLabelText('Senha'), 'senha-do-cadastro-google')
    espiao.anotarRota()
    await fireEvent.press(screen.getByRole('button', { name: 'Cadastrar' }))
    expect(await screen.findByText('Olá, Carla Convidada.')).toBeOnTheScreen()
    espiao.anotarRota()
    espiao.conferir(api)
    expect(guardado.get('cm.token')).toBe('cma_token_novo')
    expect([...guardado.keys()].sort()).toEqual(['cm.instalacao', 'cm.token'])
  })
})

describe('chamadas às rotas abertas com um token de acesso no cliente', () => {
  it('nenhuma leva o cabeçalho de autorização', async () => {
    const api = apiFalsa(rotas())
    const clientes = criarClientes({
      endereco: 'http://localhost:8000',
      lerToken: () => 'cma_guardado',
      aoNaoAutenticado: jest.fn(),
      fetch: api.fetch,
    })
    const dados = { nome: 'C', nome_de_usuario: 'c', telefone: '1', email: 'c@example.org', senha: 's' }
    await consultarConvite(clientes, 'abc123')
    await cadastrar(clientes, { token: 'abc123', ...dados })
    await verificar(clientes, 'abc123')
    await reenviarVerificacao(clientes, 'c@example.org')
    await recuperarSenha(clientes, 'c@example.org')
    await redefinirSenha(clientes, 'abc123', 'nova')
    expect(api.pedidos.map((pedido) => pedido.rota)).toEqual([
      ...ROTAS_ABERTAS.slice(0, 2),
      ...ROTAS_ABERTAS.slice(3),
    ])
    for (const pedido of api.pedidos) expect(pedido.autorizacao).toBeNull()
  })
})
