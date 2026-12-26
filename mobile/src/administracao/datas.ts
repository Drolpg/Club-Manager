import { dataDoInicio, horaDoInicio } from '@/formatos/data'

/** "dd/mm/aaaa hh:mm", recortado do texto da API, no fuso do clube. */
export function dataEHora(iso: string): string {
  return `${dataDoInicio(iso)} ${horaDoInicio(iso)}`.trim()
}
