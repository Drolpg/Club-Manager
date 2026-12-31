// Fábricas e rotas falsas de convites e usuários. Datas fixas em dezembro de 2026, no fuso do clube.
import { act, fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'

import type { components } from '@/api/esquema'

import { json, type Responder } from './apiFalsa'
import { abrirApp } from './app'
import {
  apiDoPainel,
  cobrancaDoPerfil,
  dadosDoPerfil,
  eventoDoPerfil,
  painelCompleto,
  perfil,
} from './painelFalso'

export type ConviteFalso = components['schemas']['Convite']
export type UsuarioFalso = components['schemas']['UsuarioDoAdmin']

export const ACOES_DE_ACESSO = 'GET /api/v1/acesso/acoes/'
export const CONVITES = 'GET /api/v1/acesso/convites/'
export const GERAR_CONVITE = 'POST /api/v1/acesso/convites/'
export const USUARIOS = 'GET /api/v1/acesso/usuarios/'

export const rotaDaAcaoNoUsuario = (id: string, acao: string) =>
  `POST /api/v1/acesso/usuarios/${id}/${acao}/`

export const rotaDeRegenerar = (id: string) => `POST /api/v1/acesso/convites/${id}/regenerar/`
export const rotaDeRevogar = (id: string) => `POST /api/v1/acesso/convites/${id}/revogar/`
export const rotaDoHistoricoDoConvite = (id: string) => `GET /api/v1/acesso/convites/${id}/historico/`

export function idDoConvite(numero: number): string {
  return `0c9e4f2a-0000-4000-8000-${String(700 + numero).padStart(12, '0')}`
}

export function convite(numero: number, parcial: Partial<ConviteFalso> = {}): ConviteFalso {
  return {
    id: idDoConvite(numero),
    situacao: 'ATIVO',
    gerado_por: { id: '0190a0b0-0000-7000-8000-0000000000a1', nome: 'Carla Admin' },
    gerado_em: '2026-12-10T14:05:09.123456-03:00',
    expira_em: '2026-12-11T14:05:09.123456-03:00',
    usado_em: null,
    revogado_em: null,
    acoes: ['regenerar', 'revogar'],
    ...parcial,
  }
}

export const TOKEN_DO_CONVITE = 'segredo-do-convite-123'
export const LINK_DO_CONVITE = `http://localhost:8000/cadastro?convite=${TOKEN_DO_CONVITE}`

export function conviteGerado(numero: number, link = LINK_DO_CONVITE): Responder {
  return () => json(201, { ...convite(numero), link })
}

export function listaDeConvites(...convites: ConviteFalso[]): Responder {
  return () => json(200, convites)
}

export function idDoUsuario(numero: number): string {
  return `0c9e4f2a-0000-4000-8000-${String(600 + numero).padStart(12, '0')}`
}

export function usuarioDoAdmin(numero: number, parcial: Partial<UsuarioFalso> = {}): UsuarioFalso {
  return {
    id: idDoUsuario(numero),
    nome: 'Diego Lima',
    nome_de_usuario: 'diego',
    email: 'diego@example.org',
    admin: false,
    situacao: 'ATIVO',
    tem_cargo: true,
    papel: 'DIRETOR',
    com_cargo: true,
    anonimizado: false,
    acoes: ['desativar', 'tornar_admin'],
    verificar_ate: null,
    ...parcial,
  }
}

export function listaDeUsuarios(...usuarios: UsuarioFalso[]): Responder {
  return () => json(200, usuarios)
}

/** As rotas de administração sobre as de um usuário logado. */
export function apiDaAdministracao(acoes: string[], extras: Record<string, Responder> = {}) {
  return apiDoPainel(painelCompleto(), {
    [ACOES_DE_ACESSO]: () => json(200, { acoes }),
    [CONVITES]: listaDeConvites(),
    ...extras,
  })
}

type Api = ReturnType<typeof apiDaAdministracao>

export async function abrirMais(api: Api) {
  await abrirApp(api)
  await fireEvent.press(await screen.findByRole('tab', { name: 'Mais' }))
  await screen.findByTestId('mais-sair')
}

export async function abrirConvites(api: Api) {
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  await act(async () => router.push('/convites' as never))
  await screen.findByRole('header', { name: 'Convites' })
}

export async function abrirUsuario(api: Api, id: string) {
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(`/usuario/${id}` as never))
}

export const quantos = (api: Api, rota: string) => api.pedidos.filter((pedido) => pedido.rota === rota).length

export const rotaDoHistoricoDoUsuario = (id: string) => `GET /api/v1/acesso/usuarios/${id}/historico/`

export const rotaDoPerfilDe = (id: string) => `GET /api/v1/relatorios/perfil/${id}/`
export const rotaDasCobrancasDe = (id: string) => `GET /api/v1/relatorios/perfil/${id}/cobrancas/`
export const rotaDosEventosDe = (id: string) => `GET /api/v1/relatorios/perfil/${id}/eventos/`

/** O perfil de outra pessoa como o admin o recebe, com uma cobrança e um evento, e mais por carregar. */
export function perfilDeOutro(): Responder {
  const dados = dadosDoPerfil({
    id: idDoUsuario(1),
    nome: 'Diego Lima',
    nome_de_usuario: 'diego',
    email: 'diego@example.org',
    telefone: '11911112222',
    admin: false,
  })
  const cobrancas = { itens: [cobrancaDoPerfil(1)], tem_mais: true }
  const eventos = { itens: [eventoDoPerfil(1)], tem_mais: false }
  return () => json(200, perfil({ dados, cobrancas, eventos, notificacoes: null }))
}

/** Abre a tela do usuário pelo caminho de quem usa e para no aviso do perfil. */
export async function abrirAvisoDoPerfil(api: Api, id: string) {
  await abrirUsuario(api, id)
  await fireEvent.press(await screen.findByTestId('usuario-ver-perfil'))
  await screen.findByText('Esta consulta fica registrada na auditoria.')
}

export type AparelhoFalso =components['schemas']['SessaoDoAplicativo']

export const SAIR_DO_APP = 'DELETE /api/v1/acesso/app/sessao/'

const baseDasSessoes = (usuarioId?: string) =>
  usuarioId
    ? `/api/v1/acesso/usuarios/${usuarioId}/sessoes-do-aplicativo/`
    : '/api/v1/acesso/sessoes-do-aplicativo/'

export const rotaDasSessoes = (usuarioId?: string) => `GET ${baseDasSessoes(usuarioId)}`
export const rotaDeEncerrarSessao = (id: string, usuarioId?: string) =>
  `POST ${baseDasSessoes(usuarioId)}${id}/encerrar/`
export const rotaDeEncerrarTodas = (usuarioId?: string) => `POST ${baseDasSessoes(usuarioId)}encerrar-todas/`

export function idDoAparelho(numero: number): string {
  return `0c9e4f2a-0000-4000-8000-${String(800 + numero).padStart(12, '0')}`
}

export function aparelho(numero: number, parcial: Partial<AparelhoFalso> = {}): AparelhoFalso {
  return {
    id: idDoAparelho(numero),
    plataforma: 'ANDROID',
    modelo: `Aparelho ${numero}`,
    criada_em: '2026-12-10T08:15:00-03:00',
    ultimo_uso_em: '2026-12-12T19:40:00-03:00',
    atual: false,
    ...parcial,
  }
}

export function listaDeAparelhos(...aparelhos: AparelhoFalso[]): Responder {
  return () => json(200, aparelhos)
}
