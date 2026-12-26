// Fronteira falsa das notificações do sistema (src/notificacoes/sistema.ts), para as telas e os provedores:
// permissão, token, troca de token, toque, chegada com o app aberto e bandeja programáveis. Nada de
// biblioteca nativa, de permissão real nem de FCM.
import type { EstadoDaPermissao } from '@/notificacoes/sistema'

type Ouvinte<T> = (valor: T) => void

interface Estado {
  disponivel: boolean
  permissao: EstadoDaPermissao
  respostaDoPedido: 'concedida' | 'recusada'
  token: string | null
  ultimoToque: string | null
}

const INICIAL: Estado = {
  disponivel: true,
  permissao: 'pode_pedir',
  respostaDoPedido: 'concedida',
  token: 'token-de-push-falso',
  ultimoToque: null,
}

let estado: Estado = { ...INICIAL }
const ouvintesDeToque = new Set<Ouvinte<string>>()
const ouvintesDeChegada = new Set<Ouvinte<void>>()
const ouvintesDeToken = new Set<Ouvinte<string>>()

function inscrever<T>(ouvintes: Set<Ouvinte<T>>, ouvinte: Ouvinte<T>): () => void {
  if (!estado.disponivel) return () => undefined
  ouvintes.add(ouvinte)
  return () => ouvintes.delete(ouvinte)
}

export const sistemaFalso = {
  CANAL_PEDEM_ACAO: 'pedem_acao',
  CANAL_INFORMATIVOS: 'informativos',
  pushDisponivel: jest.fn(() => estado.disponivel),
  criarCanais: jest.fn(async () => undefined),
  estadoDaPermissao: jest.fn(async () => (estado.disponivel ? estado.permissao : 'bloqueada')),
  pedirPermissao: jest.fn(async () => {
    if (!estado.disponivel) return 'recusada'
    estado.permissao = estado.respostaDoPedido === 'concedida' ? 'concedida' : 'pode_pedir'
    return estado.respostaDoPedido
  }),
  obterToken: jest.fn(async () => (estado.disponivel ? estado.token : null)),
  esquecerToken: jest.fn(async () => undefined),
  aoTrocarToken: jest.fn((ouvinte: Ouvinte<string>) => inscrever(ouvintesDeToken, ouvinte)),
  aoChegarComAppAberto: jest.fn((ouvinte: Ouvinte<void>) => inscrever(ouvintesDeChegada, ouvinte)),
  aoTocar: jest.fn((ouvinte: Ouvinte<string>) => inscrever(ouvintesDeToque, ouvinte)),
  ultimoToque: jest.fn(async () => (estado.disponivel ? estado.ultimoToque : null)),
  esquecerUltimoToque: jest.fn(async () => {
    estado.ultimoToque = null
  }),
  naoMostrarComAppAberto: jest.fn(),
  retirarDaBandeja: jest.fn(async () => undefined),
  idDaNotificacao: jest.fn(() => null),
}

/** Muda o que o aparelho falso responde (permissão, token, último toque, push no build). */
export function definirNotificacoes(parcial: Partial<Estado>): void {
  estado = { ...estado, ...parcial }
}

/** Volta ao aparelho inicial (Android com push, permissão ainda não decidida) e zera as chamadas. */
export function limparNotificacoes(): void {
  estado = { ...INICIAL }
  ouvintesDeToque.clear()
  ouvintesDeChegada.clear()
  ouvintesDeToken.clear()
  for (const funcao of Object.values(sistemaFalso)) if (jest.isMockFunction(funcao)) funcao.mockClear()
}

export function tocarNoAviso(notificacaoId: string): void {
  for (const ouvinte of ouvintesDeToque) ouvinte(notificacaoId)
}

export function chegarComAppAberto(): void {
  for (const ouvinte of ouvintesDeChegada) ouvinte()
}

export function trocarToken(token: string): void {
  for (const ouvinte of ouvintesDeToken) ouvinte(token)
}
