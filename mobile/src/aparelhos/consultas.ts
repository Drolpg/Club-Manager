// As sessões do aplicativo, as próprias ou as de um usuário, pela mesma API do site (RF-151, RF-152). A sessão
// em uso vem marcada em "atual": o app não compara IDs de usuário.
import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'

import { resultado } from '@/api/cliente'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'

export type Aparelho = components['schemas']['SessaoDoAplicativo']

/** O dono da lista: o ID do usuário, ou "proprios". */
export type DonoDosAparelhos = 'proprios' | { usuarioId: string }

export const chaveDosAparelhos = (dono: DonoDosAparelhos) =>
  ['acesso', 'aparelhos', dono === 'proprios' ? dono : dono.usuarioId] as const

export function useAparelhos(dono: DonoDosAparelhos) {
  const api = useApi()
  return useQuery({
    queryKey: chaveDosAparelhos(dono),
    queryFn: () =>
      dono === 'proprios'
        ? resultado(api.logada.GET('/api/v1/acesso/sessoes-do-aplicativo/'))
        : resultado(
            api.logada.GET('/api/v1/acesso/usuarios/{usuario_id}/sessoes-do-aplicativo/', {
              params: { path: { usuario_id: dono.usuarioId } },
            }),
          ),
    retry: false,
    staleTime: 0,
  })
}

export function useComandosDeAparelho(dono: DonoDosAparelhos) {
  const api = useApi()
  const usuarioId = dono === 'proprios' ? null : dono.usuarioId
  return useMemo(
    () => ({
      encerrar: async (id: string) => {
        await (usuarioId === null
          ? resultado(
              api.logada.POST('/api/v1/acesso/sessoes-do-aplicativo/{sessao_id}/encerrar/', {
                params: { path: { sessao_id: id } },
              }),
            )
          : resultado(
              api.logada.POST(
                '/api/v1/acesso/usuarios/{usuario_id}/sessoes-do-aplicativo/{sessao_id}/encerrar/',
                { params: { path: { usuario_id: usuarioId, sessao_id: id } } },
              ),
            ))
      },
      encerrarTodas: async () => {
        await (usuarioId === null
          ? resultado(api.logada.POST('/api/v1/acesso/sessoes-do-aplicativo/encerrar-todas/'))
          : resultado(
              api.logada.POST('/api/v1/acesso/usuarios/{usuario_id}/sessoes-do-aplicativo/encerrar-todas/', {
                params: { path: { usuario_id: usuarioId } },
              }),
            ))
      },
    }),
    [api, usuarioId],
  )
}
