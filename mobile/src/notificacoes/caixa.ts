// Os dados da caixa de notificações, só em memória (ADR-025). Nenhuma consulta daqui se refaz sozinha: um
// pedido só acontece na montagem de quem usa a consulta ou quando o próprio app a invalida, nos momentos em
// que o número e a caixa se atualizam (sem consulta periódica).
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'
import { useCallback } from 'react'

import { resultado } from '@/api/cliente'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'

import { retirarDaBandeja } from './sistema'

export type Notificacao = components['schemas']['Item']

export const POR_PAGINA = 20

const SEM_ATUALIZACAO_AUTOMATICA = {
  retry: false,
  staleTime: Infinity,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const

const CHAVE_DO_RESUMO = ['notificacoes', 'resumo'] as const
const CHAVE_DA_CAIXA = ['notificacoes', 'caixa'] as const

/** Pede de novo o número de não lidas e a caixa. */
export function atualizarNotificacoes(cliente: QueryClient): void {
  void cliente.invalidateQueries({ queryKey: CHAVE_DO_RESUMO })
  void cliente.invalidateQueries({ queryKey: CHAVE_DA_CAIXA })
}

export function useResumo() {
  const api = useApi()
  return useQuery({
    queryKey: CHAVE_DO_RESUMO,
    queryFn: () => resultado(api.logada.GET('/api/v1/notificacoes/resumo/')),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

// Da mais recente para a mais antiga; a página seguinte começa depois da última recebida.
export function useCaixa(soNaoLidas: boolean) {
  const api = useApi()
  return useInfiniteQuery({
    queryKey: [...CHAVE_DA_CAIXA, { soNaoLidas }],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      resultado(
        api.logada.GET('/api/v1/notificacoes/', {
          params: {
            query: {
              limite: POR_PAGINA,
              ...(pageParam ? { antes: pageParam } : {}),
              ...(soNaoLidas ? { nao_lidas: true } : {}),
            },
          },
        }),
      ),
    getNextPageParam: (ultima) => (ultima.tem_mais ? (ultima.itens.at(-1)?.id ?? null) : null),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

// Abrir é ler: a API marca a notificação como lida e a devolve. Ler de novo não muda a data da leitura.
export function useNotificacao(id: string) {
  const api = useApi()
  return useQuery({
    queryKey: ['notificacoes', 'item', id],
    queryFn: () =>
      resultado(
        api.logada.POST('/api/v1/notificacoes/{notificacao_id}/ler/', {
          params: { path: { notificacao_id: id } },
        }),
      ),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

// Depois de marcar todas, os avisos do app saem também da bandeja do sistema.
export function useLerTodas() {
  const api = useApi()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: () => resultado(api.logada.POST('/api/v1/notificacoes/ler-todas/')),
    onSuccess: () => {
      atualizarNotificacoes(cliente)
      retirarDaBandeja().catch(() => undefined)
    },
  })
}

export type Preferencias = components['schemas']['Preferencias']
export type ChaveDaPreferencia = 'push' | 'email_informativos'

const CHAVE_DAS_PREFERENCIAS = ['notificacoes', 'preferencias'] as const

export function usePreferencias() {
  const api = useApi()
  return useQuery({
    queryKey: CHAVE_DAS_PREFERENCIAS,
    queryFn: () => resultado(api.logada.GET('/api/v1/notificacoes/preferencias/')),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

/** Refaz a leitura das preferências só se a anterior falhou; lê o estado do cache na hora da chamada. */
export function useRefazerPreferenciasSeFalharam(): () => void {
  const cliente = useQueryClient()
  return useCallback(() => {
    if (cliente.getQueryState(CHAVE_DAS_PREFERENCIAS)?.status !== 'error') return
    void cliente.refetchQueries({ queryKey: CHAVE_DAS_PREFERENCIAS })
  }, [cliente])
}

// Cada chave é salva sozinha, enviando só ela; com falha, volta ao valor anterior (RF-159, RF-032).
export function useAlterarPreferencia() {
  const api = useApi()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: ({ chave, valor }: { chave: ChaveDaPreferencia; valor: boolean }) =>
      resultado(api.logada.PUT('/api/v1/notificacoes/preferencias/', { body: { [chave]: valor } })),
    onMutate: ({ chave, valor }) => {
      const anteriores = cliente.getQueryData<Preferencias>(CHAVE_DAS_PREFERENCIAS)
      if (anteriores) cliente.setQueryData(CHAVE_DAS_PREFERENCIAS, { ...anteriores, [chave]: valor })
      return { anteriores }
    },
    onError: (_erro, _variaveis, contexto) => {
      if (contexto?.anteriores) cliente.setQueryData(CHAVE_DAS_PREFERENCIAS, contexto.anteriores)
    },
    onSuccess: (salvas) => cliente.setQueryData(CHAVE_DAS_PREFERENCIAS, salvas),
  })
}

// Registro do aparelho para push, fora do cache: o token de push vai só no corpo, com o token de acesso, e
// sempre com a plataforma ANDROID, a única aceita (RF-157).
export function useRegistrarAparelho(): (tokenDePush: string) => Promise<void> {
  const api = useApi()
  return useCallback(
    async (tokenDePush: string) => {
      await resultado(
        api.logada.POST('/api/v1/notificacoes/aparelhos/', {
          body: { token_de_push: tokenDePush, plataforma: 'ANDROID' },
        }),
      )
    },
    [api],
  )
}

const dataEHora = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

/** A data no formato curto do site: dd/mm/aaaa, hh:mm. */
export function dataCurta(iso: string): string {
  return dataEHora.format(new Date(iso))
}

/** "24/11/2026, 10:02" vira "24/11, 10:02", para as linhas curtas; a leitura fica com a data inteira. */
export function semAno(data: string): string {
  return data.replace(/\/\d{4}/, '')
}

/** Só o dia e o mês de um instante da API. */
export function diaCurto(iso: string): string {
  return semAno(dataCurta(iso)).slice(0, 5)
}

/** O número da aba: nada com zero, "99+" acima de 99. */
export function numeroDaAba(naoLidas: number): string | undefined {
  if (naoLidas <= 0) return undefined
  return naoLidas > 99 ? '99+' : String(naoLidas)
}
