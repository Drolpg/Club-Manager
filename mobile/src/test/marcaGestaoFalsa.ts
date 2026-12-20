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
