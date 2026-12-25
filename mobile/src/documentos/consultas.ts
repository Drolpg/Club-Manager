// As consultas dos documentos e das atas, só em memória (ADR-025). Um 403 numa rota de documentos indica que
// o acesso mudou: as ações gerais são consultadas de novo (ADR-026).
import { useInfiniteQuery, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import { ErroDaApi } from '@/api/erros'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'

import { CHAVE_DAS_ACOES_DA_COMUNICACAO } from './acoesGerais'

export type DocumentoDaLista = components['schemas']['Documento']
export type DetalheDoDocumento = components['schemas']['DetalheDoDocumento']
export type VersaoDoDocumento = components['schemas']['Versao']

export const POR_PAGINA = 20

export type TipoDeDocumento = 'DOCUMENTO' | 'ATA'
export const TIPOS_DE_DOCUMENTO: readonly TipoDeDocumento[] = ['DOCUMENTO', 'ATA']

export interface FiltrosDeDocumentos {
  categoriaId: string | null
  tipo: TipoDeDocumento | null
  titulo: string
  arquivados: boolean
}

export const SEM_FILTROS_DE_DOCUMENTOS: FiltrosDeDocumentos = {
  categoriaId: null,
  tipo: null,
  titulo: '',
  arquivados: false,
}

/** O título vai como foi digitado: esta busca da API não pede um mínimo de letras. */
export const tituloDigitado = (texto: string): string => texto

const SEM_ATUALIZACAO_AUTOMATICA = {
  retry: false,
  staleTime: Infinity,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const

export function aoRecusarAcessoAosDocumentos(cliente: QueryClient, erro: unknown): void {
  if (erro instanceof ErroDaApi && erro.status === 403) {
    void cliente.invalidateQueries({ queryKey: CHAVE_DAS_ACOES_DA_COMUNICACAO })
  }
}

export async function daAreaDeDocumentos<T>(cliente: QueryClient, pedido: Promise<T>): Promise<T> {
  try {
    return await pedido
  } catch (erro) {
    aoRecusarAcessoAosDocumentos(cliente, erro)
    throw erro
  }
}

/** As categorias ativas, para o filtro e para o formulário; a API é quem diz quais estão ativas. */
export function useReferenciasDaComunicacao(habilitada: boolean) {
  const api = useApi()
  const cliente = useQueryClient()
  return useQuery({
    queryKey: ['comunicacao', 'referencias'],
    queryFn: () =>
      daAreaDeDocumentos(cliente, resultado(api.logada.GET('/api/v1/comunicacao/referencias/'))),
    enabled: habilitada,
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

/** Os documentos e as atas, do mais novo para o mais antigo, com o cursor `antes` igual ao ID do último. */
export function useDocumentos(filtros: FiltrosDeDocumentos) {
  const api = useApi()
  const cliente = useQueryClient()
  const titulo = filtros.titulo.trim()
  return useInfiniteQuery({
    queryKey: ['comunicacao', 'documentos', 'lista', { ...filtros, titulo }],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      daAreaDeDocumentos(
        cliente,
        resultado(
          api.logada.GET('/api/v1/comunicacao/documentos/', {
            params: {
              query: {
                limite: POR_PAGINA,
                ...(pageParam ? { antes: pageParam } : {}),
                ...(filtros.categoriaId ? { categoria_id: filtros.categoriaId } : {}),
                ...(filtros.tipo ? { tipo: filtros.tipo } : {}),
                ...(titulo ? { titulo } : {}),
                ...(filtros.arquivados ? { arquivados: true } : {}),
              },
            },
          }),
        ),
      ),
    getNextPageParam: (ultima) => (ultima.tem_mais ? (ultima.itens.at(-1)?.id ?? null) : null),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

/** Cada troca de filtro recomeça a lista: só a consulta em tela fica até a nova chegar. */
export function useTrocarFiltrosDeDocumentos(
  atuais: FiltrosDeDocumentos,
  definir: (novos: FiltrosDeDocumentos) => void,
): (novos: FiltrosDeDocumentos) => void {
  const cliente = useQueryClient()
  return (novos) => {
    const chave = (filtros: FiltrosDeDocumentos) =>
      JSON.stringify(['comunicacao', 'documentos', 'lista', { ...filtros, titulo: filtros.titulo.trim() }])
    const atual = chave(atuais)
    cliente.removeQueries({
      // A mesma lista pode estar aberta em outra aba: a consulta dela fica.
      type: 'inactive',
      queryKey: ['comunicacao', 'documentos', 'lista'],
      predicate: (consulta) => JSON.stringify(consulta.queryKey) !== atual,
    })
    definir(novos)
  }
}

export const chaveDoDetalheDoDocumento = (id: string) => ['comunicacao', 'documentos', 'detalhe', id] as const

/** O detalhe do documento, com as versões, os comunicados que o indexam e o campo `acoes` (RF-098). */
export function useDetalheDoDocumento(id: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useQuery({
    queryKey: chaveDoDetalheDoDocumento(id),
    queryFn: () =>
      daAreaDeDocumentos(
        cliente,
        resultado(
          api.logada.GET('/api/v1/comunicacao/documentos/{documento_id}/', {
            params: { path: { documento_id: id } },
          }),
        ),
      ),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}
