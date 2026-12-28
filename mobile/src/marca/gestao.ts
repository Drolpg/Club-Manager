// A configuração completa da marca, o histórico e as escritas, para quem a administra (RF-169).
import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
  useQueryClient,
  type QueryClient,
  type QueryKey,
} from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'

import { resultado } from '@/api/cliente'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'
import { parteDoComprovante, type ComprovanteEscolhido } from '@/arquivos/comprovantes'
import { useChaveDeEnvio } from '@/envio/useChaveDeEnvio'
import type { BaseDoEstilo } from '@/sessao/armazenamento'
import { TEXTOS } from '@/textos'

import type { EstiloDoClube } from './estilos'
import { CHAVE_DA_MARCA } from './ProvedorDeMarca'
import { ehCor } from './tema'

export type ConfiguracaoDaMarca = components['schemas']['MarcaConfiguracaoSaida']
export type DadosDaMarca = components['schemas']['AtualizarMarcaEntradaRequest']
export type DadosDoEstilo = components['schemas']['EstiloEntradaRequest']
export type TipoDeAtivo = components['schemas']['UploadAtivoEntradaTipoEnum']

export type EstiloDaGestao = components['schemas']['EstiloDaGestao'] & Pick<EstiloDoClube, 'base'>

export const CHAVE_DO_HISTORICO_DA_MARCA = ['marca-admin', 'historico'] as const
const CHAVE_DOS_ESTILOS = ['marca-admin', 'estilos'] as const
// A marca pública entra: é dela que saem o seletor de todos e o estilo em uso neste aparelho.
export const CHAVES_AO_MUDAR_ESTILO: readonly QueryKey[] = [
  CHAVE_DOS_ESTILOS,
  CHAVE_DA_MARCA,
  CHAVE_DO_HISTORICO_DA_MARCA,
]

export type SlotDeIcone =
  | 'inicio'
  | 'aprovacoes'
  | 'financeiro'
  | 'eventos'
  | 'comunicacao'
  | 'relatorios'
export type ChaveDeSlot = 'escudo' | 'simbolo_secundario' | SlotDeIcone

export interface SlotDeMarca {
  chave: ChaveDeSlot
  tipo: TipoDeAtivo
  rotulo: string
  limite: string
}

const slot = (chave: ChaveDeSlot, tipo: TipoDeAtivo, limite: string): SlotDeMarca => ({
  chave,
  tipo,
  rotulo: TEXTOS.marca.slots[chave],
  limite,
})

const { limiteDoEscudo: GRANDE, limiteDoIcone: PEQUENO } = TEXTOS.marca

// A mesma ordem do site.
export const SLOTS_DE_MARCA: readonly SlotDeMarca[] = [
  slot('escudo', 'ESCUDO', GRANDE),
  slot('simbolo_secundario', 'SIMBOLO_SECUNDARIO', GRANDE),
  slot('inicio', 'ICONE_INICIO', PEQUENO),
  slot('aprovacoes', 'ICONE_APROVACOES', PEQUENO),
  slot('financeiro', 'ICONE_FINANCEIRO', PEQUENO),
  slot('eventos', 'ICONE_EVENTOS', PEQUENO),
  slot('comunicacao', 'ICONE_COMUNICACAO', PEQUENO),
  slot('relatorios', 'ICONE_RELATORIOS', PEQUENO),
]

export function urlDoSlot(marca: ConfiguracaoDaMarca, chave: ChaveDeSlot): string | null {
  if (chave === 'escudo') return marca.escudo_url
  if (chave === 'simbolo_secundario') return marca.simbolo_secundario_url
  return marca.icones[chave] ?? null
}

/** O que está por salvar em cada slot: o ativo enviado, ou `null` para desvincular. */
export type Pendentes = Partial<
  Record<ChaveDeSlot, { id: string; largura: number; altura: number } | null>
>

export function vinculos(pendentes: Pendentes): Partial<DadosDaMarca> {
  const dados: Partial<DadosDaMarca> = {}
  const icones: Record<string, string | null> = {}
  for (const [chave, ativo] of Object.entries(pendentes)) {
    const id = ativo?.id ?? null
    if (chave === 'escudo') dados.escudo_id = id
    else if (chave === 'simbolo_secundario') dados.simbolo_secundario_id = id
    else icones[chave] = id
  }
  if (Object.keys(icones).length > 0) dados.icones = icones
  return dados
}

// A mesma consulta pública do ProvedorDeMarca: a tela lê o cache dele, sem guardar uma segunda cópia.
export function useConfiguracaoDaMarca() {
  const api = useApi()
  return useQuery({
    queryKey: CHAVE_DA_MARCA,
    queryFn: () => resultado(api.aberta.GET('/api/v1/marca/')),
  })
}

const POR_PAGINA = 20

export type RegistroDaMarca = components['schemas']['RegistroHistoricoMarca'] & { id?: string }

/** O histórico, do mais novo para o mais antigo, de 20 em 20 com o cursor `antes` (RF-193, RN-014). */
export function useHistoricoDaMarca() {
  const api = useApi()
  return useInfiniteQuery({
    queryKey: CHAVE_DO_HISTORICO_DA_MARCA,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }): Promise<{ itens: RegistroDaMarca[]; tem_mais: boolean }> => {
      const historico = await resultado(
        api.logada.GET('/api/v1/marca/historico/', {
          params: { query: { limite: POR_PAGINA, ...(pageParam ? { antes: pageParam } : {}) } },
        }),
      )
      // O servidor de antes das páginas ignora o `limite` e manda a lista inteira, sem o ID dos registros.
      return Array.isArray(historico) ? { itens: historico, tem_mais: false } : historico
    },
    getNextPageParam: (ultima) => (ultima.tem_mais ? (ultima.itens.at(-1)?.id ?? null) : null),
    retry: false,
    staleTime: 0,
  })
}

/** Todos os estilos, ativos primeiro, para quem os administra (RF-187, RF-189). */
export function useEstilosDaGestao() {
  const api = useApi()
  return useQuery({
    queryKey: CHAVE_DOS_ESTILOS,
    queryFn: async () =>
      (await resultado(api.logada.GET('/api/v1/marca/estilos/'))) as EstiloDaGestao[],
    retry: false,
    staleTime: 0,
  })
}

// A pausa depois da última letra, para a prévia não ser pedida a cada tecla.
const PAUSA_DA_PREVIA_MS = 400

/**
 * As cores que o estilo teria se fosse salvo, calculadas pela API, sem gravar (RF-188). Cada fundo e cor tem
 * a própria consulta: a resposta que chega atrasada não vale para a cor seguinte. Enquanto a nova não vem,
 * a anterior continua no desenho, e `emDia` diz que ela ainda não é a do que está escrito.
 */
export function usePreviaDoEstilo(base: BaseDoEstilo, cor: string) {
  const api = useApi()
  const corIncompleta = !ehCor(cor)
  const tom = cor.toUpperCase()
  const [pedida, definirPedida] = useState({ base, tom })
  useEffect(() => {
    if (corIncompleta) return
    const espera = setTimeout(() => definirPedida({ base, tom }), PAUSA_DA_PREVIA_MS)
    return () => clearTimeout(espera)
  }, [base, tom, corIncompleta])
  const naPausa = pedida.base !== base || pedida.tom !== tom
  const consulta = useQuery({
    queryKey: ['marca-admin', 'previa-do-estilo', pedida.base, pedida.tom],
    queryFn: async () => ({
      ...(await resultado(
        api.logada.GET('/api/v1/marca/estilos/previa/', {
          params: { query: { base: pedida.base, cor: pedida.tom } },
        }),
      )),
      base: pedida.base,
    }),
    enabled: !corIncompleta && !naPausa,
    placeholderData: keepPreviousData,
    retry: false,
    staleTime: 0,
  })
  return {
    corIncompleta,
    previa: consulta.data,
    emDia: !corIncompleta && !naPausa && consulta.isSuccess && !consulta.isPlaceholderData,
    erro: naPausa ? null : consulta.error,
    tentarDeNovo: () => void consulta.refetch(),
  }
}

// A resposta da escrita vale na hora para o app inteiro; depois a marca pública é relida.
async function aplicar(cliente: QueryClient, marca: ConfiguracaoDaMarca) {
  // Uma releitura em voo traria a marca antiga por cima da resposta.
  await cliente.cancelQueries({ queryKey: CHAVE_DA_MARCA })
  cliente.setQueryData(CHAVE_DA_MARCA, marca)
  void cliente.invalidateQueries({ queryKey: CHAVE_DA_MARCA })
}

export function useComandosDaMarca() {
  const api = useApi()
  const comChave = useChaveDeEnvio()
  const cliente = useQueryClient()
  return useMemo(() => {
    const doEstilo = (id: string) => ({ params: { path: { estilo_id: id } } })
    // Aceita, a mudança é a última vontade da pessoa: um estilo criado sem resposta, se reenviado, é um
    // pedido novo. Com a chave antiga, a API devolveria como criado um que já foi desativado.
    const mudar = async <T>(pedido: Promise<T>): Promise<T> => {
      const mudado = await pedido
      comChave.esquecer()
      return mudado
    }
    return {
      salvar: async (dados: DadosDaMarca) =>
        aplicar(cliente, await resultado(api.logada.PUT('/api/v1/marca/', { body: dados }))),
      restaurar: async (justificativa: string) =>
        aplicar(
          cliente,
          await resultado(
            api.logada.POST('/api/v1/marca/restaurar/', { body: { justificativa } }),
          ),
        ),
      criarEstilo: (dados: DadosDoEstilo) =>
        comChave(['estilo', dados], (header) =>
          resultado(api.logada.POST('/api/v1/marca/estilos/', { params: { header }, body: dados })),
        ),
      editarEstilo: (id: string, dados: DadosDoEstilo) =>
        mudar(
          resultado(
            api.logada.POST('/api/v1/marca/estilos/{estilo_id}/editar/', { ...doEstilo(id), body: dados }),
          ),
        ),
      desativarEstilo: (id: string) =>
        mudar(resultado(api.logada.POST('/api/v1/marca/estilos/{estilo_id}/desativar/', doEstilo(id)))),
      reativarEstilo: (id: string) =>
        mudar(resultado(api.logada.POST('/api/v1/marca/estilos/{estilo_id}/reativar/', doEstilo(id)))),
      enviarAtivo: (tipo: TipoDeAtivo, arquivo: ComprovanteEscolhido) =>
        comChave(['ativo', tipo, arquivo], (header) =>
          resultado(
            api.logada.POST('/api/v1/marca/ativos/', {
              params: { header },
              body: { tipo } as components['schemas']['UploadAtivoEntradaRequest'],
              bodySerializer: () => {
                const dados = new FormData()
                dados.append('tipo', tipo)
                dados.append('arquivo', parteDoComprovante(arquivo) as unknown as Blob)
                return dados
              },
            }),
          ),
        ),
    }
  }, [api, cliente, comChave])
}
