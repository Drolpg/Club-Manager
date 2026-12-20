// As escritas dos catálogos e o que cada uma deixa desatualizado.
import type { QueryKey } from '@tanstack/react-query'
import { useMemo } from 'react'

import { resultado } from '@/api/cliente'
import { useApi } from '@/api/ProvedorDaApi'

// A lista de gestão e as escolhas de motivo das aprovações e do financeiro.
export const CHAVES_AO_MUDAR_MOTIVO: readonly QueryKey[] = [
  ['aprovacoes', 'motivos'],
  ['financeiro', 'motivos'],
]

export function useComandosDeMotivo() {
  const api = useApi()
  return useMemo(() => {
    const doMotivo = (id: string) => ({ params: { path: { motivo_id: id } } })
    return {
      criar: (tipo_de_decisao: string, texto: string) =>
        resultado(api.logada.POST('/api/v1/aprovacoes/motivos/', { body: { tipo_de_decisao, texto } })),
      editar: (id: string, texto: string) =>
        resultado(
          api.logada.POST('/api/v1/aprovacoes/motivos/{motivo_id}/editar/', {
            ...doMotivo(id),
            body: { texto },
          }),
        ),
      desativar: (id: string) =>
        resultado(api.logada.POST('/api/v1/aprovacoes/motivos/{motivo_id}/desativar/', doMotivo(id))),
      reativar: (id: string) =>
        resultado(api.logada.POST('/api/v1/aprovacoes/motivos/{motivo_id}/reativar/', doMotivo(id))),
    }
  }, [api])
}
