// Consultas das saídas, dos estornos e dos lançamentos, só em memória (ADR-025). Uma recusa por falta de
// permissão reconsulta as ações gerais do financeiro (ADR-026); nada se refaz sozinho.
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'
import { dataOpcionalParaApi } from '@/formatos/data'

import { daAreaFinanceira, POR_PAGINA, SEM_ATUALIZACAO_AUTOMATICA } from './consultas'

export type ItemDeSaida = components['schemas']['SaidaItem']
export type DetalheDaSaida = components['schemas']['SaidaDetalhe']
export type ItemDeLancamento = components['schemas']['Lancamento']
export type ItemDeEstorno = components['schemas']['EstornoItem']

export const SITUACOES_DA_SAIDA = [
  'AGUARDANDO_ENVIO',
  'RECURSO_ENVIADO',
  'EM_CONFERENCIA',
  'LIQUIDADA',
  'CANCELADA',
  'ESTORNADA',
] as const

export type SituacaoDaSaida = (typeof SITUACOES_DA_SAIDA)[number]

// A fila é exclusiva e não conta como filtro: cada uma liga um parâmetro da API.
export const FILAS_DA_SAIDA = ['todas', 'envio', 'prestacao', 'atrasadas'] as const

export type FilaDaSaida = (typeof FILAS_DA_SAIDA)[number]

export interface FiltrosSaidas {
  fila: FilaDaSaida
  situacao: SituacaoDaSaida | null
  categoriaId: string | null
  setorId: string | null
  solicitanteId: string | null
  de: string
  ate: string
  busca: string
}

export const SEM_FILTROS_SAIDAS: FiltrosSaidas = {
  fila: 'todas',
  situacao: null,
  categoriaId: null,
  setorId: null,
  solicitanteId: null,
  de: '',
  ate: '',
  busca: '',
}

function filtrosDeSaidasParaApi(filtros: FiltrosSaidas) {
  return {
    ...(filtros.fila === 'envio' ? { pendentes_envio: true } : {}),
    ...(filtros.fila === 'prestacao' ? { pendentes_prestacao: true } : {}),
    ...(filtros.fila === 'atrasadas' ? { atrasadas: true } : {}),
    ...(filtros.situacao ? { situacao: filtros.situacao } : {}),
    ...(filtros.categoriaId ? { categoria_id: filtros.categoriaId } : {}),
    ...(filtros.setorId ? { setor_id: filtros.setorId } : {}),
    ...(filtros.solicitanteId ? { solicitante_id: filtros.solicitanteId } : {}),
    ...(dataOpcionalParaApi(filtros.de) ? { de: dataOpcionalParaApi(filtros.de) } : {}),
    ...(dataOpcionalParaApi(filtros.ate) ? { ate: dataOpcionalParaApi(filtros.ate) } : {}),
    ...(filtros.busca ? { busca: filtros.busca } : {}),
  }
}

export const CHAVE_DAS_SAIDAS = ['financeiro', 'saidas'] as const

export function useSaidas(filtros: FiltrosSaidas) {
  const api = useApi()
  const cliente = useQueryClient()
  const paraApi = filtrosDeSaidasParaApi(filtros)
  return useInfiniteQuery({
    queryKey: [...CHAVE_DAS_SAIDAS, paraApi],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      daAreaFinanceira(
        cliente,
        resultado(
          api.logada.GET('/api/v1/financeiro/saidas/', {
            params: { query: { limite: POR_PAGINA, ...(pageParam ? { antes: pageParam } : {}), ...paraApi } },
          }),
        ),
      ),
    getNextPageParam: (ultima) => (ultima.tem_mais ? (ultima.itens.at(-1)?.id ?? null) : null),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

/** Cada troca de fila ou de filtro recomeça a lista; só a consulta em tela fica até a nova chegar. */
export function useTrocarFiltrosSaidas(
  atuais: FiltrosSaidas,
  definir: (novos: FiltrosSaidas) => void,
): (novos: FiltrosSaidas) => void {
  const cliente = useQueryClient()
  return (novos) => {
    const atual = JSON.stringify([...CHAVE_DAS_SAIDAS, filtrosDeSaidasParaApi(atuais)])
    cliente.removeQueries({
      queryKey: CHAVE_DAS_SAIDAS,
      predicate: (consulta) => JSON.stringify(consulta.queryKey) !== atual,
    })
    definir(novos)
  }
}

// O caixa da área de saídas tem chave própria: aqui um 403 reconsulta as ações gerais do financeiro, o que a
// consulta da decisão de um gasto (aprovações) não faz.
export function useCaixaDaGestao() {
  const api = useApi()
  const cliente = useQueryClient()
  return useQuery({
    queryKey: ['financeiro', 'caixa'],
    queryFn: () => daAreaFinanceira(cliente, resultado(api.logada.GET('/api/v1/financeiro/caixa/'))),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

// Categorias de saída, setores e solicitantes (só id e nome) para os filtros, como no site (RNF-12).
export function useReferenciasDeGastos(habilitada: boolean) {
  const api = useApi()
  const cliente = useQueryClient()
  return useQuery({
    queryKey: ['financeiro', 'referencias-gastos'],
    queryFn: () =>
      daAreaFinanceira(cliente, resultado(api.logada.GET('/api/v1/financeiro/referencias-gastos/'))),
    enabled: habilitada,
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

// Lançamentos (RF-104): o cursor é "{tipo}:{id}" do último item, como a API pede.
export const ESTADOS_DO_LANCAMENTO = [
  'EM_ABERTO',
  'EM_VALIDACAO',
  'REALIZADO',
  'ENCERRADO_SEM_VALOR',
  'ESTORNADO',
] as const

export const TIPOS_DO_LANCAMENTO = ['COBRANCA', 'ENTRADA', 'SAIDA', 'ESTORNO'] as const

export interface FiltrosLancamentos {
  tipo: (typeof TIPOS_DO_LANCAMENTO)[number] | null
  estado: (typeof ESTADOS_DO_LANCAMENTO)[number] | null
  categoriaId: string | null
  de: string
  ate: string
  busca: string
}

export const SEM_FILTROS_LANCAMENTOS: FiltrosLancamentos = {
  tipo: null,
  estado: null,
  categoriaId: null,
  de: '',
  ate: '',
  busca: '',
}

function filtrosDeLancamentosParaApi(filtros: FiltrosLancamentos) {
  return {
    ...(filtros.tipo ? { tipo: filtros.tipo } : {}),
    ...(filtros.estado ? { estado: filtros.estado } : {}),
    ...(filtros.categoriaId ? { categoria_id: filtros.categoriaId } : {}),
    ...(dataOpcionalParaApi(filtros.de) ? { de: dataOpcionalParaApi(filtros.de) } : {}),
    ...(dataOpcionalParaApi(filtros.ate) ? { ate: dataOpcionalParaApi(filtros.ate) } : {}),
    ...(filtros.busca ? { busca: filtros.busca } : {}),
  }
}

export const CHAVE_DOS_LANCAMENTOS = ['financeiro', 'lancamentos'] as const

export function useLancamentos(filtros: FiltrosLancamentos) {
  const api = useApi()
  const cliente = useQueryClient()
  const paraApi = filtrosDeLancamentosParaApi(filtros)
  return useInfiniteQuery({
    queryKey: [...CHAVE_DOS_LANCAMENTOS, paraApi],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      daAreaFinanceira(
        cliente,
        resultado(
          api.logada.GET('/api/v1/financeiro/lancamentos/', {
            params: { query: { limite: POR_PAGINA, ...(pageParam ? { antes: pageParam } : {}), ...paraApi } },
          }),
        ),
      ),
    getNextPageParam: (ultima) => {
      const item = ultima.itens.at(-1)
      return ultima.tem_mais && item ? `${item.tipo}:${item.id}` : null
    },
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

/** Como nas saídas: cada troca de filtro recomeça a lista, e só a consulta em tela fica até a nova chegar. */
export function useTrocarFiltrosLancamentos(
  atuais: FiltrosLancamentos,
  definir: (novos: FiltrosLancamentos) => void,
): (novos: FiltrosLancamentos) => void {
  const cliente = useQueryClient()
  return (novos) => {
    const atual = JSON.stringify([...CHAVE_DOS_LANCAMENTOS, filtrosDeLancamentosParaApi(atuais)])
    cliente.removeQueries({
      queryKey: CHAVE_DOS_LANCAMENTOS,
      predicate: (consulta) => JSON.stringify(consulta.queryKey) !== atual,
    })
    definir(novos)
  }
}

// As categorias ativas das duas naturezas, para o filtro dos lançamentos: uma consulta só, sem `natureza`.
export function useCategoriasDosLancamentos(habilitada: boolean) {
  const api = useApi()
  const cliente = useQueryClient()
  return useQuery({
    queryKey: ['financeiro', 'categorias', 'lancamentos'],
    queryFn: () => daAreaFinanceira(cliente, resultado(api.logada.GET('/api/v1/financeiro/categorias/'))),
    enabled: habilitada,
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

// Estornos registrados (RF-083): o cursor é o id do último item; "Todos" não manda o alvo.
export const ALVOS_DO_ESTORNO = ['SAIDA', 'ENTRADA', 'COBRANCA'] as const

export type AlvoDoEstorno = (typeof ALVOS_DO_ESTORNO)[number]

const CHAVE_DOS_ESTORNOS = ['financeiro', 'estornos'] as const

/** Como nas saídas: cada troca de alvo recomeça a lista. */
export function useTrocarAlvoDosEstornos(
  atual: AlvoDoEstorno | null,
  definir: (novo: AlvoDoEstorno | null) => void,
): (novo: AlvoDoEstorno | null) => void {
  const cliente = useQueryClient()
  return (novo) => {
    const chaveAtual = JSON.stringify([...CHAVE_DOS_ESTORNOS, atual])
    cliente.removeQueries({
      // A mesma lista pode estar aberta em outra aba: a consulta dela fica.
      type: 'inactive',
      queryKey: CHAVE_DOS_ESTORNOS,
      predicate: (consulta) => JSON.stringify(consulta.queryKey) !== chaveAtual,
    })
    definir(novo)
  }
}

export function useEstornos(alvo: AlvoDoEstorno | null) {
  const api = useApi()
  const cliente = useQueryClient()
  return useInfiniteQuery({
    queryKey: [...CHAVE_DOS_ESTORNOS, alvo],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      daAreaFinanceira(
        cliente,
        resultado(
          api.logada.GET('/api/v1/financeiro/estornos/', {
            params: {
              query: {
                limite: POR_PAGINA,
                ...(pageParam ? { antes: pageParam } : {}),
                ...(alvo ? { alvo_tipo: alvo } : {}),
              },
            },
          }),
        ),
      ),
    getNextPageParam: (ultima) => (ultima.tem_mais ? (ultima.itens.at(-1)?.id ?? null) : null),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

// Detalhe, histórico e comprovantes de uma saída (RF-165).
export const chaveDoDetalheSaida = (id: string) => ['financeiro', 'saida', id] as const

export function useDetalheDaSaida(id: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useQuery({
    queryKey: chaveDoDetalheSaida(id),
    queryFn: () =>
      daAreaFinanceira(
        cliente,
        resultado(
          api.logada.GET('/api/v1/financeiro/saidas/{saida_id}/', { params: { path: { saida_id: id } } }),
        ),
      ),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

export function useHistoricoDaSaida(id: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useQuery({
    queryKey: [...chaveDoDetalheSaida(id), 'historico'],
    queryFn: () =>
      daAreaFinanceira(
        cliente,
        resultado(
          api.logada.GET('/api/v1/financeiro/saidas/{saida_id}/historico/', {
            params: { path: { saida_id: id } },
          }),
        ),
      ),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

async function bytesETipo(
  pedido: Promise<{ data?: ArrayBuffer; error?: unknown; response: Response }>,
): Promise<{ bytes: ArrayBuffer; tipo: string }> {
  let tipo = ''
  const bytes = await resultado(
    pedido.then((resposta) => {
      tipo = resposta.response.headers.get('Content-Type') ?? ''
      return resposta
    }),
  )
  return { bytes, tipo }
}

// Comprovantes pela rota autenticada, com bytes e Content-Type, para o cache privado (ADR-025).
export function baixarComprovanteDoEnvio(
  api: ReturnType<typeof useApi>,
  saidaId: string,
  envioId: string,
): Promise<{ bytes: ArrayBuffer; tipo: string }> {
  return bytesETipo(
    api.logada.GET('/api/v1/financeiro/saidas/{saida_id}/envios/{envio_id}/comprovante/', {
      params: { path: { saida_id: saidaId, envio_id: envioId } },
      parseAs: 'arrayBuffer',
    }),
  )
}

export function baixarComprovanteDaPrestacao(
  api: ReturnType<typeof useApi>,
  saidaId: string,
  prestacaoId: string,
): Promise<{ bytes: ArrayBuffer; tipo: string }> {
  return bytesETipo(
    api.logada.GET('/api/v1/financeiro/saidas/{saida_id}/prestacoes/{prestacao_id}/comprovante/', {
      params: { path: { saida_id: saidaId, prestacao_id: prestacaoId } },
      parseAs: 'arrayBuffer',
    }),
  )
}
