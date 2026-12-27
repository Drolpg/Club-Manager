// Fábricas e rotas falsas da personalização da marca. Ficam sobre as rotas da administração.
import { act, screen } from '@testing-library/react-native'
import { router } from 'expo-router'

import type { components } from '@/api/esquema'

import { json, type Responder } from './apiFalsa'
import { abrirApp } from './app'
import { MARCA_DO_CLUBE } from './marcaFalsa'
import {
  ACOES_DE_APROVACOES,
  ACOES_DE_COMUNICACAO,
  ACOES_DE_EVENTOS,
  ACOES_DO_FINANCEIRO,
  comAcoes,
} from './painelFalso'
import { apiDaAdministracao } from './usuariosFalsos'

export type ConfiguracaoFalsa = components['schemas']['MarcaConfiguracaoSaida']

export const MARCA = 'GET /api/v1/marca/'
export const SALVAR_MARCA = 'PUT /api/v1/marca/'
export const ACOES_DA_MARCA = 'GET /api/v1/marca/acoes/'
export const ENVIAR_ATIVO = 'POST /api/v1/marca/ativos/'
export const RESTAURAR_MARCA = 'POST /api/v1/marca/restaurar/'
export const HISTORICO_DA_MARCA = 'GET /api/v1/marca/historico/'

export type RegistroDaMarcaFalso = components['schemas']['RegistroHistoricoMarca']

export function urlDoAtivo(numero: number): string {
  return `/api/v1/marca/ativos/0190a0b0-0000-7000-8000-${String(numero).padStart(12, '0')}/`
}

export function idDoAtivo(numero: number): string {
  return urlDoAtivo(numero).split('/').at(-2) as string
}

export function ativoEnviado(numero: number, tipo = 'ESCUDO'): Responder {
  return () =>
    json(201, {
      id: idDoAtivo(numero),
      tipo,
      mime: 'image/png',
      largura: 128,
      altura: 96,
      tamanho: 900,
      url: urlDoAtivo(numero),
    })
}

export function registroDaMarca(parcial: Partial<RegistroDaMarcaFalso> = {}): RegistroDaMarcaFalso {
  return {
    ator_id: null,
    ator: null,
    acao: 'MARCA_ATUALIZADA',
    item_tipo: 'item',
    item_id: idDoAtivo(1),
    justificativa: '',
    dados: {},
    criado_em: '2026-03-05T14:07:00-03:00',
    ...parcial,
  }
}

export function marcaVigente(parcial: Partial<ConfiguracaoFalsa> = {}): ConfiguracaoFalsa {
  return { ...(MARCA_DO_CLUBE as ConfiguracaoFalsa), ...parcial }
}

/** O admin que pode gerenciar a marca, sem ações nos outros módulos. */
export function apiDaMarca(extras: Record<string, Responder> = {}, vigente = marcaVigente()) {
  return apiDaAdministracao([], {
    [ACOES_DE_APROVACOES]: comAcoes(),
    [ACOES_DO_FINANCEIRO]: comAcoes(),
    [ACOES_DE_EVENTOS]: comAcoes(),
    [ACOES_DE_COMUNICACAO]: comAcoes(),
    [ACOES_DA_MARCA]: comAcoes('gerenciar_marca'),
    [MARCA]: () => json(200, vigente),
    ...extras,
  })
}

export async function abrirMarca(api: ReturnType<typeof apiDaMarca>) {
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  await act(async () => router.push('/marca' as never))
  await screen.findByRole('header', { name: 'Personalização da marca' })
}
