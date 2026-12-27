// Estilos do clube falsos: o que a leitura pública traz e o que a gestão vê.
import { act, screen } from '@testing-library/react-native'
import { router } from 'expo-router'

import type { components } from '@/api/esquema'
import { MARCA_NEUTRA } from '@/marca/marcaNeutra'

import { json, type Responder } from './apiFalsa'
import { abrirApp } from './app'
import { apiDaMarca } from './marcaGestaoFalsa'

export type EstiloFalso = components['schemas']['EstiloDoClube']
export type EstiloDaGestaoFalso = components['schemas']['EstiloDaGestao']
export type PreviaFalsa = components['schemas']['PreviaDoEstilo']

export const ESTILOS = 'GET /api/v1/marca/estilos/'
export const CRIAR_ESTILO = 'POST /api/v1/marca/estilos/'
export const PREVIA = 'GET /api/v1/marca/estilos/previa/'
export const rotaDoEstilo = (numero: number, acao: 'editar' | 'desativar' | 'reativar') =>
  `POST /api/v1/marca/estilos/${idDoEstilo(numero)}/${acao}/`

export const idDoEstilo = (numero: number) => `0190e500-0000-7000-8000-${String(numero).padStart(12, '0')}`

/** As cores que só o estilo tem, para distingui-lo do tema em que se apoia. */
export const CORES_DO_ESTILO = { fundo: '#1A0B2E', noDestaque: '#B794F4' } as const

export function estiloDoClube(numero: number, parcial: Partial<EstiloFalso> = {}): EstiloFalso {
  const base = parcial.base ?? 'escuro'
  return {
    id: idDoEstilo(numero),
    nome: `Estilo ${numero}`,
    base,
    cor: '#6D28D9',
    tokens: { ...MARCA_NEUTRA.temas[base as 'claro' | 'escuro'], '--fundo': CORES_DO_ESTILO.fundo },
    marca_no_destaque: CORES_DO_ESTILO.noDestaque,
    ...parcial,
  }
}

export function estiloDaGestao(
  numero: number,
  parcial: Partial<EstiloDaGestaoFalso> = {},
): EstiloDaGestaoFalso {
  return { ...estiloDoClube(numero, parcial), ativo: true, sinal_parecido: null, ...parcial }
}

export function previaDoEstilo(parcial: Partial<PreviaFalsa> = {}): PreviaFalsa {
  const { tokens, marca_no_destaque } = estiloDoClube(1)
  return { tokens, marca_no_destaque, cor_ajustada: null, sinal_parecido: null, ...parcial }
}

/** Quem administra a marca, com estes estilos e as escritas que a API aceita. */
export function apiDosEstilos(estilos: EstiloDaGestaoFalso[], extras: Record<string, Responder> = {}) {
  return apiDaMarca({
    [ESTILOS]: () => json(200, estilos),
    [PREVIA]: () => json(200, previaDoEstilo()),
    [CRIAR_ESTILO]: () => json(201, estiloDaGestao(9)),
    [rotaDoEstilo(1, 'desativar')]: () => json(200, estiloDaGestao(1, { ativo: false })),
    ...extras,
  })
}

export async function abrirEstilos(api: ReturnType<typeof apiDosEstilos>) {
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  await act(async () => router.push('/estilos' as never))
  await screen.findByRole('header', { name: 'Estilos do clube' })
}
