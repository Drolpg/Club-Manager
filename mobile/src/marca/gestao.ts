// A configuração completa da marca, o histórico e as escritas, para quem a administra (RF-169).
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'

import { resultado } from '@/api/cliente'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'
import { parteDoComprovante, type ComprovanteEscolhido } from '@/arquivos/comprovantes'
import { useChaveDeEnvio } from '@/envio/useChaveDeEnvio'
import { TEXTOS } from '@/textos'

import { CHAVE_DA_MARCA } from './ProvedorDeMarca'

export type ConfiguracaoDaMarca = components['schemas']['MarcaConfiguracaoSaida']
export type DadosDaMarca = components['schemas']['AtualizarMarcaEntradaRequest']
export type DadosDoEstilo = components['schemas']['EstiloEntradaRequest']
export type TipoDeAtivo = components['schemas']['UploadAtivoEntradaTipoEnum']

export const CHAVE_DO_HISTORICO_DA_MARCA = ['marca-admin', 'historico'] as const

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

export function useHistoricoDaMarca() {
  const api = useApi()
  return useQuery({
    queryKey: CHAVE_DO_HISTORICO_DA_MARCA,
    queryFn: () => resultado(api.logada.GET('/api/v1/marca/historico/')),
    retry: false,
    staleTime: 0,
  })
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
  return useMemo(
    () => ({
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
    }),
    [api, cliente, comChave],
  )
}
