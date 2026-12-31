// Os usuários como o admin os vê: situação, papel, cargo e as ações são os que a API informa (ADR-026).
import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'

import { resultado } from '@/api/cliente'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'

export type Usuario = components['schemas']['UsuarioDoAdmin']

export const CHAVE_DOS_USUARIOS = ['acesso', 'usuarios'] as const

export const SITUACOES_DO_USUARIO = ['AGUARDANDO_VERIFICACAO', 'ATIVO', 'INATIVO'] as const

export interface FiltrosDeUsuarios {
  situacao: (typeof SITUACOES_DO_USUARIO)[number] | null
  busca: string
}

export const SEM_FILTROS_DE_USUARIOS: FiltrosDeUsuarios = { situacao: null, busca: '' }

/** A lista inteira fica na chave de todos: é nela que a tela de um usuário procura o seu. */
export function useUsuarios({ situacao, busca }: FiltrosDeUsuarios = SEM_FILTROS_DE_USUARIOS) {
  const api = useApi()
  const query = { ...(situacao ? { situacao } : {}), ...(busca ? { busca } : {}) }
  return useQuery({
    queryKey: situacao || busca ? [...CHAVE_DOS_USUARIOS, query] : CHAVE_DOS_USUARIOS,
    queryFn: () => resultado(api.logada.GET('/api/v1/acesso/usuarios/', { params: { query } })),
    retry: false,
    staleTime: 0,
  })
}

export function useComandosDeUsuario(id: string) {
  const api = useApi()
  return useMemo(() => {
    const doUsuario = { params: { path: { usuario_id: id } } }
    return {
      desativar: () =>
        resultado(api.logada.POST('/api/v1/acesso/usuarios/{usuario_id}/desativar/', doUsuario)),
      reativar: () => resultado(api.logada.POST('/api/v1/acesso/usuarios/{usuario_id}/reativar/', doUsuario)),
      tornar_admin: () =>
        resultado(api.logada.POST('/api/v1/acesso/usuarios/{usuario_id}/tornar-admin/', doUsuario)),
      remover_admin: () =>
        resultado(api.logada.POST('/api/v1/acesso/usuarios/{usuario_id}/remover-admin/', doUsuario)),
      reenviar_verificacao: () =>
        resultado(api.logada.POST('/api/v1/acesso/usuarios/{usuario_id}/reenviar-verificacao/', doUsuario)),
      excluir_cadastro: () =>
        resultado(api.logada.POST('/api/v1/acesso/usuarios/{usuario_id}/excluir-cadastro/', doUsuario)),
      corrigir_nome: (nome: string) =>
        resultado(
          api.logada.POST('/api/v1/acesso/usuarios/{usuario_id}/nome/', { ...doUsuario, body: { nome } }),
        ),
      trocar_email: (email: string) =>
        resultado(
          api.logada.POST('/api/v1/acesso/usuarios/{usuario_id}/trocar-email/', {
            ...doUsuario,
            body: { email },
          }),
        ),
    }
  }, [api, id])
}
