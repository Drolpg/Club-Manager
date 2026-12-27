// Estilos do clube falsos: o que a leitura pública traz.
import type { components } from '@/api/esquema'
import { MARCA_NEUTRA } from '@/marca/marcaNeutra'

export type EstiloFalso = components['schemas']['EstiloDoClube']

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
