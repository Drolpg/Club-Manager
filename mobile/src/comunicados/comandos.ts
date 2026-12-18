// Os comandos dos comunicados: o app envia o que foi escolhido ou digitado, e a API confere quem pode, a
// situação e os campos (RNF-16). Depois de cada um, o que ele muda é atualizado no cache (ADR-025).
import { useMutation, useQueryClient } from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import { useApi } from '@/api/ProvedorDaApi'

import { aoFalharNoComunicado, aoReagir, type ReacoesDoComunicado } from './consultas'

/**
 * Reagir (RF-167): o app envia só o tipo tocado. Reagir, trocar ou retirar é decisão da API, que devolve as
 * contagens, a reação de quem pediu e quem reagiu.
 */
export function useReagir(comunicadoId: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (tipo: string) =>
      resultado(
        api.logada.POST('/api/v1/comunicacao/comunicados/{comunicado_id}/reacao/', {
          params: { path: { comunicado_id: comunicadoId } },
          body: { tipo },
        }),
      ),
    onSuccess: (reacoes: ReacoesDoComunicado) => aoReagir(cliente, comunicadoId, reacoes),
    onError: (erro) => aoFalharNoComunicado(cliente, comunicadoId, erro),
  })
}
