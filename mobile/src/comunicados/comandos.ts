// Os comandos dos comunicados: o app envia o que foi escolhido ou digitado, e a API confere quem pode, a
// situação e os campos (RNF-16). Depois de cada um, o que ele muda é atualizado no cache (ADR-025).
import { useMutation, useQueryClient } from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import { useApi } from '@/api/ProvedorDaApi'

import { aoRecusarAcessoAosDocumentos } from '@/documentos/consultas'

import {
  aoAtualizarComunicado,
  aoFalharNoComunicado,
  aoMudarComentarios,
  aoReagir,
  type Comunicado,
  type ReacoesDoComunicado,
} from './consultas'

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

/** Comentar (RF-136): a lista é consultada de novo, para o comentário novo entrar na ordem da API. */
export function useComentar(comunicadoId: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (texto: string) =>
      resultado(
        api.logada.POST('/api/v1/comunicacao/comunicados/{comunicado_id}/comentarios/', {
          params: { path: { comunicado_id: comunicadoId } },
          body: { texto },
        }),
      ),
    onSuccess: () => aoMudarComentarios(cliente, comunicadoId),
    onError: (erro) => aoFalharNoComunicado(cliente, comunicadoId, erro),
  })
}

interface PedidoDeComunicado {
  tipo: string
  titulo: string
  texto: string
  documentosIds: string[]
}

/** Publicar comunicado ou pauta (RF-132, RF-133): o detalhe criado entra no cache e o feed é consultado. */
export function usePublicar() {
  const api = useApi()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: ({ tipo, titulo, texto, documentosIds }: PedidoDeComunicado) =>
      resultado(
        api.logada.POST('/api/v1/comunicacao/comunicados/', {
          body: { tipo, titulo, texto, documentos_ids: documentosIds },
        }),
      ),
    onSuccess: (criado: Comunicado) => aoAtualizarComunicado(cliente, criado),
    onError: (erro) => aoRecusarAcessoAosDocumentos(cliente, erro),
  })
}
