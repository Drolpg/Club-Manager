// Os comandos dos comunicados: o app envia o que foi escolhido ou digitado, e a API confere quem pode, a
// situação e os campos (RNF-16). Depois de cada um, o que ele muda é atualizado no cache (ADR-025).
import { useMutation, useQueryClient } from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'
import { useChaveDeEnvio } from '@/envio/useChaveDeEnvio'

import { aoRecusarAcessoAosDocumentos } from '@/documentos/consultas'

import {
  aoAtualizarComentario,
  aoAtualizarComunicado,
  aoFalharNoComentario,
  aoFalharNoComunicado,
  aoMudarComentarios,
  aoReagir,
  type ComentarioDoComunicado,
  type Comunicado,
  type ReacoesDoComunicado,
} from './consultas'

/**
 * Reagir (RF-167): o app envia só o tipo tocado. Reagir, trocar ou retirar é decisão da API, que devolve as
 * contagens, a reação de quem pediu e quem reagiu.
 *
 * A mesma rota reage e retira. Por isso a reação `atual`, a que a tela mostra, faz parte do envio: depois de
 * uma queda, o toque para retirar a reação que já apareceu é outro envio, e não a repetição do primeiro.
 */
export function useReagir(comunicadoId: string, atual: string | null) {
  const api = useApi()
  const comChave = useChaveDeEnvio({ soOUltimo: true })
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (tipo: string) =>
      comChave(['reacao', comunicadoId, tipo, atual], (header) =>
        resultado(
          api.logada.POST('/api/v1/comunicacao/comunicados/{comunicado_id}/reacao/', {
            params: { path: { comunicado_id: comunicadoId }, header },
            body: { tipo },
          }),
        ),
      ),
    onSuccess: (reacoes: ReacoesDoComunicado) => aoReagir(cliente, comunicadoId, reacoes),
    onError: (erro) => aoFalharNoComunicado(cliente, comunicadoId, erro),
  })
}

/** Comentar (RF-136): a lista é consultada de novo, para o comentário novo entrar na ordem da API. */
export function useComentar(comunicadoId: string) {
  const api = useApi()
  const comChave = useChaveDeEnvio()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (texto: string) =>
      comChave(['comentario', comunicadoId, texto], (header) =>
        resultado(
          api.logada.POST('/api/v1/comunicacao/comunicados/{comunicado_id}/comentarios/', {
            params: { path: { comunicado_id: comunicadoId }, header },
            body: { texto },
          }),
        ),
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
  const comChave = useChaveDeEnvio()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: ({ tipo, titulo, texto, documentosIds }: PedidoDeComunicado) =>
      comChave(['comunicado', tipo, titulo, texto, documentosIds], (header) =>
        resultado(
          api.logada.POST('/api/v1/comunicacao/comunicados/', {
            params: { header },
            body: { tipo, titulo, texto, documentos_ids: documentosIds },
          }),
        ),
      ),
    onSuccess: (criado: Comunicado) => aoAtualizarComunicado(cliente, criado),
    onError: (erro) => aoRecusarAcessoAosDocumentos(cliente, erro),
  })
}

interface PedidoDeEdicao {
  titulo: string
  texto: string
  documentosIds: string[]
}

/** Editar o comunicado (RF-135): a lista de documentos é a inteira, e a API confere a situação. */
export function useEditarComunicado(comunicadoId: string) {
  const api = useApi()
  const comChave = useChaveDeEnvio({ soOUltimo: true })
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: ({ titulo, texto, documentosIds }: PedidoDeEdicao) =>
      comChave(['edicao', comunicadoId, titulo, texto, documentosIds], (header) =>
        resultado(
          api.logada.POST('/api/v1/comunicacao/comunicados/{comunicado_id}/editar/', {
            params: { path: { comunicado_id: comunicadoId }, header },
            body: { titulo, texto, documentos_ids: documentosIds },
          }),
        ),
      ),
    onSuccess: (atualizado: Comunicado) => aoAtualizarComunicado(cliente, atualizado),
    onError: (erro) => aoFalharNoComunicado(cliente, comunicadoId, erro),
  })
}

/** Fixar (RF-134): o detalhe devolvido entra no cache e o feed é consultado de novo. */
export function useFixar(comunicadoId: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: () =>
      resultado(
        api.logada.POST('/api/v1/comunicacao/comunicados/{comunicado_id}/fixar/', {
          params: { path: { comunicado_id: comunicadoId } },
        }),
      ),
    onSuccess: (atualizado: Comunicado) => aoAtualizarComunicado(cliente, atualizado),
    onError: (erro) => aoFalharNoComunicado(cliente, comunicadoId, erro),
  })
}

/** Desafixar (RF-134). */
export function useDesafixar(comunicadoId: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: () =>
      resultado(
        api.logada.POST('/api/v1/comunicacao/comunicados/{comunicado_id}/desafixar/', {
          params: { path: { comunicado_id: comunicadoId } },
        }),
      ),
    onSuccess: (atualizado: Comunicado) => aoAtualizarComunicado(cliente, atualizado),
    onError: (erro) => aoFalharNoComunicado(cliente, comunicadoId, erro),
  })
}

/** Despublicar com motivo (RF-137, RN-014): sai do feed, a fixação cai e nada é apagado. */
export function useDespublicar(comunicadoId: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (motivo: string) =>
      resultado(
        api.logada.POST('/api/v1/comunicacao/comunicados/{comunicado_id}/despublicar/', {
          params: { path: { comunicado_id: comunicadoId } },
          body: { motivo },
        }),
      ),
    onSuccess: (atualizado: Comunicado) => aoAtualizarComunicado(cliente, atualizado),
    onError: (erro) => aoFalharNoComunicado(cliente, comunicadoId, erro),
  })
}

/** Republicar (RF-137): o comunicado despublicado volta ao feed. */
export function useRepublicar(comunicadoId: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: () =>
      resultado(
        api.logada.POST('/api/v1/comunicacao/comunicados/{comunicado_id}/republicar/', {
          params: { path: { comunicado_id: comunicadoId } },
        }),
      ),
    onSuccess: (atualizado: Comunicado) => aoAtualizarComunicado(cliente, atualizado),
    onError: (erro) => aoFalharNoComunicado(cliente, comunicadoId, erro),
  })
}

/** Editar o próprio comentário (RF-136): a resposta substitui o comentário na lista. */
export function useEditarComentario(comunicadoId: string, comentarioId: string) {
  const api = useApi()
  const comChave = useChaveDeEnvio({ soOUltimo: true })
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (texto: string) =>
      comChave(['edicao', comentarioId, texto], (header) =>
        resultado(
          api.logada.POST('/api/v1/comunicacao/comentarios/{comentario_id}/editar/', {
            params: { path: { comentario_id: comentarioId }, header },
            body: { texto },
          }),
        ),
      ),
    onSuccess: (comentario: ComentarioDoComunicado) =>
      aoAtualizarComentario(cliente, comunicadoId, comentario),
    onError: (erro) => aoFalharNoComentario(cliente, comunicadoId, erro),
  })
}

/** Ocultar (RF-137): sem motivo pelo próprio autor, com motivo pela gerência; a API exige o que falta. */
export function useOcultarComentario(comunicadoId: string, comentarioId: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (motivo: string | null) =>
      resultado(
        api.logada.POST('/api/v1/comunicacao/comentarios/{comentario_id}/ocultar/', {
          params: { path: { comentario_id: comentarioId } },
          // `motivo` é opcional na API; o tipo gerado o marca como obrigatório por causa do valor padrão.
          body: (motivo === null ? {} : { motivo }) as components['schemas']['MotivoOpcionalRequest'],
        }),
      ),
    onSuccess: (comentario: ComentarioDoComunicado) =>
      aoAtualizarComentario(cliente, comunicadoId, comentario),
    onError: (erro) => aoFalharNoComentario(cliente, comunicadoId, erro),
  })
}

/** Reexibir (RF-137): o comentário volta a ficar visível. */
export function useReexibirComentario(comunicadoId: string, comentarioId: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: () =>
      resultado(
        api.logada.POST('/api/v1/comunicacao/comentarios/{comentario_id}/reexibir/', {
          params: { path: { comentario_id: comentarioId } },
        }),
      ),
    onSuccess: (comentario: ComentarioDoComunicado) =>
      aoAtualizarComentario(cliente, comunicadoId, comentario),
    onError: (erro) => aoFalharNoComentario(cliente, comunicadoId, erro),
  })
}
