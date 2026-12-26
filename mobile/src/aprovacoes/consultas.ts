// As consultas das aprovações, só em memória (ADR-025). Nenhuma se refaz sozinha: um pedido só acontece na
// montagem de quem usa a consulta, ao puxar a lista para baixo ou quando o próprio app a invalida.
import { useInfiniteQuery, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import { ErroDaApi } from '@/api/erros'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'

import { CHAVE_DAS_ACOES_GERAIS } from './acoesGerais'

export type ItemDaLista = components['schemas']['ItemDaLista']
export type Detalhe = components['schemas']['AprovacoesDetalhe']
export type Versao = components['schemas']['VersaoInfo']
export type RegistroDoHistorico = components['schemas']['AprovacoesHistorico']

export const POR_PAGINA = 20

export const SITUACOES = [
  'EM_ANALISE',
  'RETIRADA',
  'CONTESTADA',
  'RECUSADA',
  'APROVADA',
  'EM_EXECUCAO',
  'ENCERRADA',
  'CANCELADA',
] as const

export type Situacao = (typeof SITUACOES)[number]

export interface Filtros {
  tipo: string | null
  situacao: Situacao | null
  minhas: boolean
  busca: string
}

export const SEM_FILTROS: Filtros = { tipo: null, situacao: null, minhas: false, busca: '' }

export const SEM_ATUALIZACAO_AUTOMATICA = {
  retry: false,
  staleTime: Infinity,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const

/**
 * Uma recusa por falta de permissão numa rota da área diz que o acesso mudou (por exemplo, o cargo foi
 * retirado): as ações gerais são consultadas de novo, e a aba some se a API disser que o usuário não vê mais.
 */
export function aoRecusarAcesso(cliente: QueryClient, erro: unknown): void {
  if (erro instanceof ErroDaApi && erro.status === 403) {
    void cliente.invalidateQueries({ queryKey: CHAVE_DAS_ACOES_GERAIS })
  }
}

// Espera o pedido e, se a API recusar por permissão, avisa as ações gerais antes de devolver o erro.
async function daArea<T>(cliente: QueryClient, pedido: Promise<T>): Promise<T> {
  try {
    return await pedido
  } catch (erro) {
    aoRecusarAcesso(cliente, erro)
    throw erro
  }
}

// Da que espera há mais tempo para a mais recente, inteira, como a API devolve (RF-044).
export function useFila() {
  const api = useApi()
  const cliente = useQueryClient()
  return useQuery({
    queryKey: ['aprovacoes', 'fila'],
    queryFn: () => daArea(cliente, resultado(api.logada.GET('/api/v1/aprovacoes/fila/'))),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

// Da mais recente para a mais antiga, 20 por vez; a página seguinte começa depois da última recebida
// (RF-122). Cada combinação de filtros é uma consulta própria, que recomeça do começo.
export function useSolicitacoes(filtros: Filtros) {
  const api = useApi()
  const cliente = useQueryClient()
  return useInfiniteQuery({
    queryKey: ['aprovacoes', 'lista', filtros],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      daArea(
        cliente,
        resultado(
          api.logada.GET('/api/v1/aprovacoes/solicitacoes/', {
            params: {
              query: {
                limite: POR_PAGINA,
                ...(pageParam ? { antes: pageParam } : {}),
                ...(filtros.tipo ? { tipo: filtros.tipo } : {}),
                ...(filtros.situacao ? { situacao: filtros.situacao } : {}),
                ...(filtros.minhas ? { minhas: true } : {}),
                ...(filtros.busca ? { busca: filtros.busca } : {}),
              },
            },
          }),
        ),
      ),
    getNextPageParam: (ultima) => (ultima.tem_mais ? (ultima.itens.at(-1)?.id ?? null) : null),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

/**
 * Troca os filtros da lista: as listas guardadas de outras combinações são descartadas, para a nova
 * combinação recomeçar do começo, com um pedido novo, mesmo que já tenha sido vista antes.
 */
export function useTrocarFiltros(
  atuais: Filtros,
  definir: (novos: Filtros) => void,
): (novos: Filtros) => void {
  const cliente = useQueryClient()
  return (novos) => {
    const chaveAtual = JSON.stringify(['aprovacoes', 'lista', atuais])
    cliente.removeQueries({
      queryKey: ['aprovacoes', 'lista'],
      predicate: (consulta) => JSON.stringify(consulta.queryKey) !== chaveAtual,
    })
    definir(novos)
  }
}

// Os tipos registrados, para a escolha "Tipo" dos filtros.
export function useTipos() {
  const api = useApi()
  const cliente = useQueryClient()
  return useQuery({
    queryKey: ['aprovacoes', 'tipos'],
    queryFn: () => daArea(cliente, resultado(api.logada.GET('/api/v1/aprovacoes/tipos/'))),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

export const chaveDoDetalhe = (id: string) => ['aprovacoes', 'detalhe', id] as const
export const chaveDoHistorico = (id: string) => ['aprovacoes', 'historico', id] as const

// Versões, decisões, indicação e o campo `acoes`, com o que quem pergunta pode fazer agora (RF-043).
export function useDetalhe(id: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useQuery({
    queryKey: chaveDoDetalhe(id),
    queryFn: () =>
      daArea(
        cliente,
        resultado(
          api.logada.GET('/api/v1/aprovacoes/solicitacoes/{solicitacao_id}/', {
            params: { path: { solicitacao_id: id } },
          }),
        ),
      ),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

// Do mais recente para o mais antigo; o ator nulo é o sistema.
export function useHistorico(id: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useQuery({
    queryKey: chaveDoHistorico(id),
    queryFn: () =>
      daArea(
        cliente,
        resultado(
          api.logada.GET('/api/v1/aprovacoes/solicitacoes/{solicitacao_id}/historico/', {
            params: { path: { solicitacao_id: id } },
          }),
        ),
      ),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

// Apoio à decisão de um gasto em análise. Uma recusa aqui não diz nada sobre a área de aprovações: a seção
// só some, sem erro, e as ações gerais não são consultadas de novo.
export function useVisaoDoCaixa(habilitada: boolean) {
  const api = useApi()
  return useQuery({
    queryKey: ['aprovacoes', 'caixa'],
    queryFn: () => resultado(api.logada.GET('/api/v1/financeiro/caixa/')),
    enabled: habilitada,
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

// Os motivos ativos de um tipo de decisão, para a escolha do motivo (RN-011).
export function useMotivos(tipoDeDecisao: string | null) {
  const api = useApi()
  const cliente = useQueryClient()
  return useQuery({
    queryKey: ['aprovacoes', 'motivos', tipoDeDecisao],
    queryFn: () =>
      daArea(
        cliente,
        resultado(
          api.logada.GET('/api/v1/aprovacoes/motivos/', {
            params: { query: { tipo_de_decisao: tipoDeDecisao ?? '' } },
          }),
        ),
      ),
    enabled: tipoDeDecisao !== null,
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

// O arquivo da cotação de um gasto, em bytes, pela rota autenticada; o tipo vem da resposta.
export async function baixarCotacao(
  api: ReturnType<typeof useApi>,
  cotacaoId: string,
): Promise<{ bytes: ArrayBuffer; tipo: string }> {
  let tipo = ''
  const bytes = await resultado(
    api.logada
      .GET('/api/v1/financeiro/cotacoes/{cotacao_id}/', {
        params: { path: { cotacao_id: cotacaoId } },
        parseAs: 'arrayBuffer',
      })
      .then((resposta) => {
        tipo = resposta.response.headers.get('Content-Type') ?? ''
        return resposta
      }),
  )
  return { bytes, tipo }
}
