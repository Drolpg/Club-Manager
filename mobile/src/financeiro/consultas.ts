// Consultas do módulo financeiro, só em memória (ADR-025). Nenhuma se refaz sozinha fora de montagem,
// puxar para atualizar ou invalidação explícita.
import { useInfiniteQuery, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import { ErroDaApi } from '@/api/erros'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'
import { dataOpcionalParaApi } from '@/formatos/data'

import { CHAVE_DAS_ACOES_DO_FINANCEIRO } from './acoesGerais'

/** As datas do pagamento vêm só nas do próprio devedor, e a API de antes não as manda. */
export type ItemDeCobranca = components['schemas']['CobrancaItem'] &
  Partial<Pick<components['schemas']['MinhaCobrancaItem'], 'pagamento_registrado_em' | 'data_pagamento'>>
export type DetalheDaCobranca = components['schemas']['CobrancaDetalhe']
export type CategoriaEntrada = components['schemas']['FinanceiroCategoria']
export type ChavePix = components['schemas']['ChavePix']
export type PessoaEscolha = components['schemas']['FinanceiroPessoa']
export type RegistroDoHistorico = components['schemas']['FinanceiroHistorico']
export type PagamentoDaCobranca = components['schemas']['FinanceiroPagamento']

export const POR_PAGINA = 20

export const SITUACOES_DA_COBRANCA = [
  'ABERTA',
  'EM_VALIDACAO',
  'ATRASADA',
  'PAGA',
  'ISENTA',
  'CANCELADA',
  'PERDOADA',
  'RENEGOCIADA',
  'ESTORNADA',
] as const

export type SituacaoDaCobranca = (typeof SITUACOES_DA_COBRANCA)[number]

export interface FiltrosMinhasCobrancas {
  situacao: SituacaoDaCobranca | null
}

export interface FiltrosCobrancasGestao {
  situacao: SituacaoDaCobranca | null
  pessoaId: string | null
  categoriaId: string | null
  de: string
  ate: string
  inadimplentes: boolean
  busca: string
}

/** Uma área da aba Financeiro: a tela guarda os filtros, para eles continuarem ao trocar de opção. */
export interface PropsDaArea<Filtros> {
  filtros: Filtros
  aoFiltrar: (novos: Filtros) => void
}

export const SEM_FILTROS_MINHAS: FiltrosMinhasCobrancas = { situacao: null }

export const SEM_FILTROS_GESTAO: FiltrosCobrancasGestao = {
  situacao: null,
  pessoaId: null,
  categoriaId: null,
  de: '',
  ate: '',
  inadimplentes: false,
  busca: '',
}

export const SEM_ATUALIZACAO_AUTOMATICA = {
  retry: false,
  staleTime: Infinity,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const

/**
 * Uma recusa por falta de permissão numa rota da gestão indica que o acesso mudou: reconsulta as ações
 * gerais do financeiro para que opções sem acesso desapareçam (ADR-026).
 */
export function aoRecusarAcessoFinanceiro(cliente: QueryClient, erro: unknown): void {
  if (erro instanceof ErroDaApi && erro.status === 403) {
    void cliente.invalidateQueries({ queryKey: CHAVE_DAS_ACOES_DO_FINANCEIRO })
  }
}

export async function daAreaFinanceira<T>(cliente: QueryClient, pedido: Promise<T>): Promise<T> {
  try {
    return await pedido
  } catch (erro) {
    aoRecusarAcessoFinanceiro(cliente, erro)
    throw erro
  }
}

// Próprias cobranças do usuário ativo, 20 por vez, com cursor `antes` igual ao ID do último item (RF-124).
export function useMinhasCobrancas(filtros: FiltrosMinhasCobrancas) {
  const api = useApi()
  return useInfiniteQuery({
    queryKey: ['financeiro', 'minhas-cobrancas', filtros],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      resultado(
        api.logada.GET('/api/v1/financeiro/minhas-cobrancas/', {
          params: {
            query: {
              limite: POR_PAGINA,
              ...(pageParam ? { antes: pageParam } : {}),
              ...(filtros.situacao ? { situacao: filtros.situacao } : {}),
            },
          },
        }),
      ),
    getNextPageParam: (ultima) => (ultima.tem_mais ? (ultima.itens.at(-1)?.id ?? null) : null),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

// Lista de gestão de cobranças do clube, 20 por vez, com filtros de situação, categoria, período e atraso.
export function useCobrancas(filtros: FiltrosCobrancasGestao) {
  const api = useApi()
  const cliente = useQueryClient()
  const de = dataOpcionalParaApi(filtros.de)
  const ate = dataOpcionalParaApi(filtros.ate)
  return useInfiniteQuery({
    queryKey: ['financeiro', 'cobrancas', { ...filtros, de, ate }],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      daAreaFinanceira(
        cliente,
        resultado(
          api.logada.GET('/api/v1/financeiro/cobrancas/', {
            params: {
              query: {
                limite: POR_PAGINA,
                ...(pageParam ? { antes: pageParam } : {}),
                ...(filtros.situacao ? { situacao: filtros.situacao } : {}),
                ...(filtros.pessoaId ? { devedor_id: filtros.pessoaId } : {}),
                ...(filtros.categoriaId ? { categoria_id: filtros.categoriaId } : {}),
                ...(de ? { de } : {}),
                ...(ate ? { ate } : {}),
                ...(filtros.inadimplentes ? { inadimplentes: true } : {}),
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

export function useTrocarFiltrosMinhas(
  atuais: FiltrosMinhasCobrancas,
  definir: (novos: FiltrosMinhasCobrancas) => void,
): (novos: FiltrosMinhasCobrancas) => void {
  const cliente = useQueryClient()
  return (novos) => {
    const chaveAtual = JSON.stringify(['financeiro', 'minhas-cobrancas', atuais])
    cliente.removeQueries({
      queryKey: ['financeiro', 'minhas-cobrancas'],
      predicate: (consulta) => JSON.stringify(consulta.queryKey) !== chaveAtual,
    })
    definir(novos)
  }
}

export function useTrocarFiltrosGestao(
  atuais: FiltrosCobrancasGestao,
  definir: (novos: FiltrosCobrancasGestao) => void,
): (novos: FiltrosCobrancasGestao) => void {
  const cliente = useQueryClient()
  return (novos) => {
    const chaveAtual = JSON.stringify([
      'financeiro',
      'cobrancas',
      { ...atuais, de: dataOpcionalParaApi(atuais.de), ate: dataOpcionalParaApi(atuais.ate) },
    ])
    cliente.removeQueries({
      queryKey: ['financeiro', 'cobrancas'],
      predicate: (consulta) => JSON.stringify(consulta.queryKey) !== chaveAtual,
    })
    definir(novos)
  }
}

export function useCategoriasEntrada(habilitada = true) {
  const api = useApi()
  const cliente = useQueryClient()
  return useQuery({
    queryKey: ['financeiro', 'categorias', 'ENTRADA'],
    queryFn: () =>
      daAreaFinanceira(
        cliente,
        resultado(
          api.logada.GET('/api/v1/financeiro/categorias/', {
            params: { query: { natureza: 'ENTRADA' } },
          }),
        ),
      ),
    enabled: habilitada,
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

export function useChavesPix(habilitada = true) {
  const api = useApi()
  const cliente = useQueryClient()
  return useQuery({
    queryKey: ['financeiro', 'chaves-pix'],
    queryFn: () => daAreaFinanceira(cliente, resultado(api.logada.GET('/api/v1/financeiro/chaves-pix/'))),
    enabled: habilitada,
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

export function usePessoasEscolha(
  finalidade: 'devedor' | 'recebedor' | 'suspensao',
  habilitada = true,
) {
  const api = useApi()
  return useQuery({
    queryKey: ['financeiro', 'pessoas', finalidade],
    queryFn: () =>
      resultado(
        api.logada.GET('/api/v1/financeiro/pessoas/', {
          params: { query: { finalidade } },
        }),
      ),
    enabled: habilitada,
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

// Os motivos ativos para uma decisão financeira (RN-011).
export function useMotivosFinanceiro(tipoDeDecisao: string | null) {
  const api = useApi()
  const cliente = useQueryClient()
  return useQuery({
    queryKey: ['financeiro', 'motivos', tipoDeDecisao],
    queryFn: () =>
      daAreaFinanceira(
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

export const chaveDoDetalheCobranca = (id: string) => ['financeiro', 'cobranca', id] as const
export const chaveDoHistoricoCobranca = (id: string) => ['financeiro', 'cobranca', id, 'historico'] as const

export function useDetalheDaCobranca(id: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useQuery({
    queryKey: chaveDoDetalheCobranca(id),
    queryFn: () =>
      daAreaFinanceira(
        cliente,
        resultado(
          api.logada.GET('/api/v1/financeiro/cobrancas/{cobranca_id}/', {
            params: { path: { cobranca_id: id } },
          }),
        ),
      ),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

export function useHistoricoDaCobranca(id: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useQuery({
    queryKey: chaveDoHistoricoCobranca(id),
    queryFn: () =>
      daAreaFinanceira(
        cliente,
        resultado(
          api.logada.GET('/api/v1/financeiro/cobrancas/{cobranca_id}/historico/', {
            params: { path: { cobranca_id: id } },
          }),
        ),
      ),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

// Comprovante de um pagamento pela rota autenticada, devolvendo bytes e Content-Type (ADR-025).
export async function baixarComprovante(
  api: ReturnType<typeof useApi>,
  cobrancaId: string,
  pagamentoId: string,
): Promise<{ bytes: ArrayBuffer; tipo: string }> {
  let tipo = ''
  const bytes = await resultado(
    api.logada
      .GET('/api/v1/financeiro/cobrancas/{cobranca_id}/pagamentos/{pagamento_id}/comprovante/', {
        params: { path: { cobranca_id: cobrancaId, pagamento_id: pagamentoId } },
        parseAs: 'arrayBuffer',
      })
      .then((resposta) => {
        tipo = resposta.response.headers.get('Content-Type') ?? ''
        return resposta
      }),
  )
  return { bytes, tipo }
}

// Recibo em PDF de uma cobrança paga pela rota autenticada (ADR-025).
export async function baixarRecibo(
  api: ReturnType<typeof useApi>,
  cobrancaId: string,
): Promise<{ bytes: ArrayBuffer; tipo: string }> {
  let tipo = ''
  const bytes = await resultado(
    api.logada
      .GET('/api/v1/financeiro/cobrancas/{cobranca_id}/recibo/', {
        params: { path: { cobranca_id: cobrancaId } },
        parseAs: 'arrayBuffer',
      })
      .then((resposta) => {
        tipo = resposta.response.headers.get('Content-Type') ?? ''
        return resposta
      }),
  )
  return { bytes, tipo }
}

// Entradas sem devedor e devoluções (RF-071, RF-164): lista, resumo, detalhe, histórico e comprovante.
export type ItemDeEntrada = components['schemas']['Entrada']

export const SITUACOES_DA_ENTRADA = ['EM_VALIDACAO', 'VALIDADA', 'REJEITADA', 'ESTORNADA'] as const

export type SituacaoDaEntrada = (typeof SITUACOES_DA_ENTRADA)[number]

export interface FiltrosEntradas {
  situacao: SituacaoDaEntrada | null
  categoriaId: string | null
  de: string
  ate: string
  busca: string
}

export const SEM_FILTROS_ENTRADAS: FiltrosEntradas = {
  situacao: null,
  categoriaId: null,
  de: '',
  ate: '',
  busca: '',
}

function filtrosDeEntradasParaApi(filtros: FiltrosEntradas) {
  return { ...filtros, de: dataOpcionalParaApi(filtros.de), ate: dataOpcionalParaApi(filtros.ate) }
}

export function useEntradas(filtros: FiltrosEntradas) {
  const api = useApi()
  const cliente = useQueryClient()
  const paraApi = filtrosDeEntradasParaApi(filtros)
  return useInfiniteQuery({
    queryKey: ['financeiro', 'entradas', paraApi],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      daAreaFinanceira(
        cliente,
        resultado(
          api.logada.GET('/api/v1/financeiro/entradas/', {
            params: {
              query: {
                limite: POR_PAGINA,
                ...(pageParam ? { antes: pageParam } : {}),
                ...(paraApi.situacao ? { situacao: paraApi.situacao } : {}),
                ...(paraApi.categoriaId ? { categoria_id: paraApi.categoriaId } : {}),
                ...(paraApi.de ? { de: paraApi.de } : {}),
                ...(paraApi.ate ? { ate: paraApi.ate } : {}),
                ...(paraApi.busca ? { busca: paraApi.busca } : {}),
              },
            },
          }),
        ),
      ),
    getNextPageParam: (ultima) => (ultima.tem_mais ? (ultima.itens.at(-1)?.id ?? null) : null),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

// O resumo consolida só as entradas validadas, então a situação escolhida na lista não vai para ele. A busca
// vai: o total é o do que a lista mostra.
export function useResumoEntradas(filtros: FiltrosEntradas) {
  const api = useApi()
  const cliente = useQueryClient()
  const { categoriaId, de, ate, busca } = filtrosDeEntradasParaApi(filtros)
  return useQuery({
    queryKey: ['financeiro', 'entradas-resumo', { categoriaId, de, ate, busca }],
    queryFn: () =>
      daAreaFinanceira(
        cliente,
        resultado(
          api.logada.GET('/api/v1/financeiro/entradas/resumo/', {
            params: {
              query: {
                ...(categoriaId ? { categoria_id: categoriaId } : {}),
                ...(de ? { de } : {}),
                ...(ate ? { ate } : {}),
                ...(busca ? { busca } : {}),
              },
            },
          }),
        ),
      ),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

export function useTrocarFiltrosEntradas(
  atuais: FiltrosEntradas,
  definir: (novos: FiltrosEntradas) => void,
): (novos: FiltrosEntradas) => void {
  const cliente = useQueryClient()
  // Lista e resumo recomeçam a cada troca de filtro; só a consulta em tela fica até a nova chegar.
  return (novos) => {
    const { categoriaId, de, ate, busca } = filtrosDeEntradasParaApi(atuais)
    const listaAtual = JSON.stringify(['financeiro', 'entradas', filtrosDeEntradasParaApi(atuais)])
    const resumoAtual = JSON.stringify([
      'financeiro',
      'entradas-resumo',
      { categoriaId, de, ate, busca },
    ])
    for (const [prefixo, atual] of [
      ['entradas', listaAtual],
      ['entradas-resumo', resumoAtual],
    ] as const) {
      cliente.removeQueries({
        queryKey: ['financeiro', prefixo],
        predicate: (consulta) => JSON.stringify(consulta.queryKey) !== atual,
      })
    }
    definir(novos)
  }
}

export const chaveDoDetalheEntrada = (id: string) => ['financeiro', 'entrada', id] as const

export function useDetalheDaEntrada(id: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useQuery({
    queryKey: chaveDoDetalheEntrada(id),
    queryFn: () =>
      daAreaFinanceira(
        cliente,
        resultado(
          api.logada.GET('/api/v1/financeiro/entradas/{entrada_id}/', {
            params: { path: { entrada_id: id } },
          }),
        ),
      ),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

export function useHistoricoDaEntrada(id: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useQuery({
    queryKey: ['financeiro', 'entrada', id, 'historico'],
    queryFn: () =>
      daAreaFinanceira(
        cliente,
        resultado(
          api.logada.GET('/api/v1/financeiro/entradas/{entrada_id}/historico/', {
            params: { path: { entrada_id: id } },
          }),
        ),
      ),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

// Comprovante de uma entrada pela rota autenticada, devolvendo bytes e Content-Type (ADR-025).
export async function baixarComprovanteDaEntrada(
  api: ReturnType<typeof useApi>,
  entradaId: string,
): Promise<{ bytes: ArrayBuffer; tipo: string }> {
  let tipo = ''
  const bytes = await resultado(
    api.logada
      .GET('/api/v1/financeiro/entradas/{entrada_id}/comprovante/', {
        params: { path: { entrada_id: entradaId } },
        parseAs: 'arrayBuffer',
      })
      .then((resposta) => {
        tipo = resposta.response.headers.get('Content-Type') ?? ''
        return resposta
      }),
  )
  return { bytes, tipo }
}

// Recorrências e suspensões (RF-050, RF-064): listas completas da API, sem paginação.
export type ItemDeRecorrencia = components['schemas']['Recorrencia']
export type ItemDeSuspensao = components['schemas']['Suspensao']

// "todas" inclui as inativas (recorrências) ou as encerradas (suspensões); sem ele, só as em vigor.
export interface FiltrosPorSituacaoEPessoa {
  todas: boolean
  pessoaId: string | null
}

export const SEM_FILTROS_POR_SITUACAO_E_PESSOA: FiltrosPorSituacaoEPessoa = { todas: false, pessoaId: null }

export function useRecorrencias(filtros: FiltrosPorSituacaoEPessoa, habilitada = true) {
  const api = useApi()
  const cliente = useQueryClient()
  return useQuery({
    queryKey: ['financeiro', 'recorrencias', filtros],
    queryFn: () =>
      daAreaFinanceira(
        cliente,
        resultado(
          api.logada.GET('/api/v1/financeiro/recorrencias/', {
            params: {
              query: {
                ...(filtros.todas ? { todas: true } : {}),
                ...(filtros.pessoaId ? { devedor_id: filtros.pessoaId } : {}),
              },
            },
          }),
        ),
      ),
    enabled: habilitada,
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

export function useHistoricoDaRecorrencia(id: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useQuery({
    queryKey: ['financeiro', 'recorrencia', id, 'historico'],
    queryFn: () =>
      daAreaFinanceira(
        cliente,
        resultado(
          api.logada.GET('/api/v1/financeiro/recorrencias/{recorrencia_id}/historico/', {
            params: { path: { recorrencia_id: id } },
          }),
        ),
      ),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

/** As pessoas distintas de uma lista já carregada, por nome, sem consultar a lista geral (RNF-12). */
export function pessoasDistintas(pessoas: PessoaEscolha[]): PessoaEscolha[] {
  const porId = new Map(pessoas.map((pessoa) => [pessoa.id, pessoa]))
  return [...porId.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}

export function useSuspensoes(filtros: FiltrosPorSituacaoEPessoa) {
  const api = useApi()
  const cliente = useQueryClient()
  return useQuery({
    queryKey: ['financeiro', 'suspensoes', filtros],
    queryFn: () =>
      daAreaFinanceira(
        cliente,
        resultado(
          api.logada.GET('/api/v1/financeiro/suspensoes/', {
            params: {
              query: {
                ...(filtros.todas ? { todas: true } : {}),
                ...(filtros.pessoaId ? { diretor_id: filtros.pessoaId } : {}),
              },
            },
          }),
        ),
      ),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

export function useHistoricoDaSuspensao(id: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useQuery({
    queryKey: ['financeiro', 'suspensao', id, 'historico'],
    queryFn: () =>
      daAreaFinanceira(
        cliente,
        resultado(
          api.logada.GET('/api/v1/financeiro/suspensoes/{suspensao_id}/historico/', {
            params: { path: { suspensao_id: id } },
          }),
        ),
      ),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}
