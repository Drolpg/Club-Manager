import type { UseQueryResult } from '@tanstack/react-query'

import { TEXTOS } from '@/textos'
import { Texto } from '@/ui'

import { FalhaDaArea } from './FalhaDaArea'

export type ConsultaDaLista = Pick<UseQueryResult<unknown>, 'data' | 'isError' | 'error' | 'refetch'>

/** No lugar das opções que ainda não chegaram: o carregamento, ou a falha com "Tentar de novo" (RF-171). */
export function EstadoDaLista({ consulta }: { consulta: ConsultaDaLista }) {
  if (consulta.data !== undefined) return null
  if (consulta.isError) {
    return <FalhaDaArea erro={consulta.error} aoTentar={() => void consulta.refetch()} />
  }
  return <Texto variante="suave">{TEXTOS.carregando}</Texto>
}
