// O que o usuário pode ver ou iniciar no financeiro, como a API informa (ADR-026). O app não decide
// permissão nem lê cargo ou papel (RNF-16).
import { useQuery } from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import { useApi } from '@/api/ProvedorDaApi'

export const CHAVE_DAS_ACOES_DO_FINANCEIRO = ['financeiro', 'acoes-gerais'] as const

const VER_COBRANCAS = 'ver_cobrancas'
const CRIAR_COBRANCA = 'criar_cobranca'
const CRIAR_COBRANCAS_EM_LOTE = 'criar_cobrancas_em_lote'
const VER_ENTRADAS = 'ver_entradas'
const REGISTRAR_ENTRADA = 'registrar_entrada'
const VER_RECORRENCIAS = 'ver_recorrencias'
const CRIAR_RECORRENCIA = 'criar_recorrencia'
const VER_SUSPENSOES = 'ver_suspensoes'
const CRIAR_SUSPENSAO = 'criar_suspensao'
const VER_SAIDAS = 'ver_saidas'
const VER_LANCAMENTOS = 'ver_lancamentos'
const PEDIR_GASTO = 'pedir_gasto'

// Consultada ao entrar na área logada, na volta ao primeiro plano e na volta da rede.
export function useAcoesGeraisFinanceiro({ refetchOnMount = true } = {}) {
  const api = useApi()
  return useQuery({
    queryKey: CHAVE_DAS_ACOES_DO_FINANCEIRO,
    queryFn: () => resultado(api.logada.GET('/api/v1/financeiro/acoes/')),
    retry: false,
    staleTime: 0,
    refetchOnMount,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  })
}

function useTemAcao(acao: string, opcoes?: { refetchOnMount: boolean }): boolean {
  return useAcoesGeraisFinanceiro(opcoes).data?.acoes.includes(acao) ?? false
}

// Os dois de "Mais" leem o que já foi consultado, sem perguntar de novo só por ela aparecer.
export function useGerenciaCategoriasFinanceiras(): boolean {
  return useTemAcao('gerenciar_categorias', { refetchOnMount: false })
}

export function useGerenciaChavesPix(): boolean {
  return useTemAcao('gerenciar_chaves_pix', { refetchOnMount: false })
}

/** Se a API diz que o usuário vê a lista de gestão de cobranças. Sem resposta, não vê. */
export function useVeCobrancas(): boolean {
  return useTemAcao(VER_COBRANCAS)
}

/** Se a API diz que o usuário pode criar cobrança avulsa. */
export function usePodeCriarCobranca(): boolean {
  return useTemAcao(CRIAR_COBRANCA)
}

/** Se a API diz que o usuário pode criar cobranças em lote. */
export function usePodeCriarLote(): boolean {
  return useTemAcao(CRIAR_COBRANCAS_EM_LOTE)
}

/** Se a API diz que o usuário vê as entradas sem devedor. */
export function useVeEntradas(): boolean {
  return useTemAcao(VER_ENTRADAS)
}

/** Se a API diz que o usuário pode registrar entrada sem devedor. */
export function usePodeRegistrarEntrada(): boolean {
  return useTemAcao(REGISTRAR_ENTRADA)
}

/** Se a API diz que o usuário vê as recorrências. */
export function useVeRecorrencias(): boolean {
  return useTemAcao(VER_RECORRENCIAS)
}

/** Se a API diz que o usuário pode criar recorrência. */
export function usePodeCriarRecorrencia(): boolean {
  return useTemAcao(CRIAR_RECORRENCIA)
}

/** Se a API diz que o usuário vê as suspensões. */
export function useVeSuspensoes(): boolean {
  return useTemAcao(VER_SUSPENSOES)
}

/** Se a API diz que o usuário pode criar suspensão. */
export function usePodeCriarSuspensao(): boolean {
  return useTemAcao(CRIAR_SUSPENSAO)
}

/** Se a API diz que o usuário vê as saídas (com o caixa e os estornos registrados). */
export function useVeSaidas(): boolean {
  return useTemAcao(VER_SAIDAS)
}

/** Se a API diz que o usuário vê os lançamentos. */
export function useVeLancamentos(): boolean {
  return useTemAcao(VER_LANCAMENTOS)
}

/** Se a API diz que o usuário pode pedir um gasto (a mesma conferência da rota de gastos). */
export function usePedeGasto(): boolean {
  return useTemAcao(PEDIR_GASTO)
}
