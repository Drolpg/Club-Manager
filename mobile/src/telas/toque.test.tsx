import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'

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
import { caixaFalsa, notificacao } from '@/test/caixaFalsa'
import { marcaDoClube } from '@/test/marcaFalsa'
import {
  chegarComAppAberto,
  definirNotificacoes,
  limparNotificacoes,
  sistemaFalso,
  tocarNoAviso,
} from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const AVISO = notificacao({ titulo: 'Papel de administrador', texto: 'Seu papel de administrador mudou.' })
const LER = `POST /api/v1/notificacoes/${AVISO.id}/ler/`

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
})

afterEach(() => {
  jest.restoreAllMocks()
})

function api(extras: Record<string, Responder> = {}) {
  return apiFalsa({
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
    'GET /api/v1/acesso/app/sessao/': sessaoAtual(),
    'POST /api/v1/acesso/app/sessao/': respostaDeLogin(),
    'DELETE /api/v1/acesso/app/sessao/': semConteudo,
    ...caixaFalsa([AVISO]).rotas,
    ...extras,
  })
}

function contar(falsa: ReturnType<typeof apiFalsa>, rota: string) {
  return falsa.pedidos.filter((pedido) => pedido.rota === rota).length
}

async function abrirDentro(falsa: ReturnType<typeof apiFalsa>) {
  guardado.set('cm.token', 'cma_guardado')
  await abrirApp(falsa)
}

async function entrarPorSenha() {
  await fireEvent.changeText(await screen.findByLabelText('Nome de usuário ou e-mail'), 'ana')
  await fireEvent.changeText(screen.getByLabelText('Senha'), 'senha-secreta')
  await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }))
  await screen.findByText(/^Olá/)
}

describe('push com o app aberto', () => {
  it('não vira aviso do sistema e atualiza o número e a caixa aberta pela API', async () => {
    const falsa = api()
    await abrirDentro(falsa)
    await screen.findByText(/^Olá/)
    await fireEvent.press(screen.getByRole('tab', { name: /^Notificações/ }))
    await screen.findByText('Papel de administrador')
    const resumos = contar(falsa, 'GET /api/v1/notificacoes/resumo/')
    const caixas = contar(falsa, 'GET /api/v1/notificacoes/')
    await act(async () => chegarComAppAberto())
    await waitFor(() => expect(contar(falsa, 'GET /api/v1/notificacoes/resumo/')).toBe(resumos + 1))
    await waitFor(() => expect(contar(falsa, 'GET /api/v1/notificacoes/')).toBe(caixas + 1))
    expect(sistemaFalso.naoMostrarComAppAberto).toHaveBeenCalled()
  })
})

describe('toque no push', () => {
  it('com o app fechado, a sessão confirmada abre a notificação do ID e a marca como lida', async () => {
    definirNotificacoes({ ultimoToque: AVISO.id })
    const falsa = api()
    await abrirDentro(falsa)
    expect(await screen.findByText('Seu papel de administrador mudou.')).toBeOnTheScreen()
    expect(screen.getByText('Este item ainda não abre no app.')).toBeOnTheScreen()
    expect(contar(falsa, LER)).toBe(1)
    expect(sistemaFalso.esquecerUltimoToque).toHaveBeenCalled()
  })

  it('com o app em segundo plano ou aberto, o toque abre a notificação', async () => {
    const falsa = api()
    await abrirDentro(falsa)
    await screen.findByText(/^Olá/)
    await act(async () => tocarNoAviso(AVISO.id))
    expect(await screen.findByText('Seu papel de administrador mudou.')).toBeOnTheScreen()
    expect(contar(falsa, LER)).toBe(1)
  })

  it('aberta pelo toque, "Voltar" leva à caixa, e a aba mostra a caixa depois', async () => {
    await abrirDentro(api())
    await screen.findByText(/^Olá/)
    await act(async () => tocarNoAviso(AVISO.id))
    await screen.findByText('Seu papel de administrador mudou.')
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('button', { name: 'Marcar todas como lidas' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('tab', { name: 'Início' }))
    await fireEvent.press(screen.getByRole('tab', { name: /^Notificações/ }))
    expect(await screen.findByRole('button', { name: 'Marcar todas como lidas' })).toBeOnTheScreen()
    expect(screen.queryByText('Este item ainda não abre no app.')).toBeNull()
  })

  it('enquanto a abertura confere a sessão, o toque espera e é atendido depois da confirmação', async () => {
    let liberar: () => void = () => undefined
    const falsa = api({
      'GET /api/v1/acesso/app/sessao/': () =>
        new Promise((resolver) => {
          liberar = () => resolver(json(200, { usuario: sessaoAtualUsuario(), sessao: sessaoAtualSessao() }))
        }),
    })
    await abrirDentro(falsa)
    await waitFor(() => expect(contar(falsa, 'GET /api/v1/acesso/app/sessao/')).toBe(1))
    await act(async () => tocarNoAviso(AVISO.id))
    expect(contar(falsa, LER)).toBe(0)
    await act(async () => liberar())
    expect(await screen.findByText('Seu papel de administrador mudou.')).toBeOnTheScreen()
    expect(contar(falsa, LER)).toBe(1)
  })

  it('se a API responde que a notificação não existe, abre a caixa, sem texto de erro', async () => {
    const falsa = api({ [LER]: erroDaApi(404, 'NOT_FOUND', 'Não encontrada.') })
    await abrirDentro(falsa)
    await screen.findByText(/^Olá/)
    await act(async () => tocarNoAviso(AVISO.id))
    expect(await screen.findByRole('button', { name: 'Marcar todas como lidas' })).toBeOnTheScreen()
    expect(screen.queryByText('Algo deu errado. Tente de novo.')).toBeNull()
    expect(screen.queryByText('Não encontrada.')).toBeNull()
  })

  it('sem sessão, o toque é descartado e o login seguinte não abre a notificação', async () => {
    definirNotificacoes({ ultimoToque: AVISO.id })
    const falsa = api()
    await abrirApp(falsa)
    await screen.findByLabelText('Nome de usuário ou e-mail')
    await act(async () => tocarNoAviso(AVISO.id))
    await entrarPorSenha()
    await waitFor(() => expect(contar(falsa, 'GET /api/v1/notificacoes/resumo/')).toBeGreaterThan(0))
    expect(contar(falsa, LER)).toBe(0)
    expect(screen.queryByText('Seu papel de administrador mudou.')).toBeNull()
  })

  it('com a sessão recusada pela API, o toque é descartado e o login seguinte não o abre', async () => {
    definirNotificacoes({ ultimoToque: AVISO.id })
    const falsa = api({ 'GET /api/v1/acesso/app/sessao/': erroDaApi(401, 'NOT_AUTHENTICATED') })
    await abrirDentro(falsa)
    expect(await screen.findByText('Sua sessão terminou. Entre de novo.')).toBeOnTheScreen()
    await entrarPorSenha()
    await waitFor(() => expect(contar(falsa, 'GET /api/v1/notificacoes/resumo/')).toBeGreaterThan(0))
    expect(contar(falsa, LER)).toBe(0)
  })

  it('com o app fechado e sem rede, espera o "Tentar de novo" e então abre a notificação', async () => {
    definirNotificacoes({ ultimoToque: AVISO.id })
    const falsa = api()
    falsa.desligarRede()
    await abrirDentro(falsa)
    expect(await screen.findByText('Sem conexão')).toBeOnTheScreen()
    expect(contar(falsa, LER)).toBe(0)
    falsa.ligarRede()
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('Seu papel de administrador mudou.')).toBeOnTheScreen()
    expect(contar(falsa, LER)).toBe(1)
  })

  it('o toque não grava nada no aparelho', async () => {
    definirNotificacoes({ ultimoToque: AVISO.id })
    await abrirDentro(api())
    await screen.findByText('Seu papel de administrador mudou.')
    expect([...guardado.keys()].sort()).toEqual(['cm.instalacao', 'cm.token'])
  })
})

function sessaoAtualUsuario() {
  return {
    id: '0190a0b0-0000-7000-8000-0000000000a1',
    nome: 'Ana Diretora',
    nome_de_usuario: 'ana',
    email: 'ana@example.org',
    admin: false,
    situacao: 'ATIVO',
    tem_cargo: false,
  }
}

function sessaoAtualSessao() {
  return {
    id: '0190a0b0-0000-7000-8000-0000000000c3',
    plataforma: 'ANDROID',
    modelo: 'Pixel 8',
    criada_em: '2026-12-06T12:00:00Z',
    ultimo_uso_em: '2026-12-06T12:00:00Z',
    atual: true,
  }
}
