// A consulta do painel do "Início", só em memória (ADR-025). Quem escolhe o painel completo ou o básico é a
// API, pelo campo `tipo` (RF-102, RF-103).
import { keepPreviousData, queryOptions, useQuery, useQueryClient } from '@tanstack/react-query'
import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'

import { resultado } from '@/api/cliente'
import { ErroDaApi } from '@/api/erros'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'
import { CHAVE_DAS_ACOES_GERAIS } from '@/aprovacoes/acoesGerais'
import { CHAVE_DAS_ACOES_DA_COMUNICACAO } from '@/documentos/acoesGerais'
import { CHAVE_DAS_ACOES_DE_EVENTOS } from '@/eventos/acoesGerais'
import { CHAVE_DAS_ACOES_DO_FINANCEIRO } from '@/financeiro/acoesGerais'

export type DadosDoPainel = components['schemas']['Dashboard']
export type DadosDoPainelCompleto = components['schemas']['DashboardCompleto']
export type DadosDoPainelBasico = components['schemas']['DashboardBasico']
export type CobrancasDoPainel = components['schemas']['MinhasCobrancas']

const ACOES_GERAIS = [
  CHAVE_DAS_ACOES_GERAIS,
  CHAVE_DAS_ACOES_DO_FINANCEIRO,
  CHAVE_DAS_ACOES_DE_EVENTOS,
  CHAVE_DAS_ACOES_DA_COMUNICACAO,
]

// Sem mês escolhido, vale o corrente, que a API devolve.
function useOpcoesDoPainel(mes: string | null) {
  const api = useApi()
  const cliente = useQueryClient()
  return queryOptions({
    queryKey: ['relatorios', 'painel', mes ?? 'corrente'],
    queryFn: async () => {
      try {
        return await resultado(
          api.logada.GET('/api/v1/relatorios/dashboard/', { params: { query: mes ? { mes } : {} } }),
        )
      } catch (erro) {
        // Uma recusa indica que o acesso mudou (ADR-026).
        if (erro instanceof ErroDaApi && erro.status === 403) {
          for (const queryKey of ACOES_GERAIS) void cliente.invalidateQueries({ queryKey })
        }
        throw erro
      }
    },
    retry: false,
  })
}

/**
 * A próxima cobrança a vencer do próprio usuário, que só o painel diz qual é. Aproveita o painel que o "Início"
 * já recebeu, sem o pedir de novo; sem ele, não há próxima.
 */
export function useProximaCobranca() {
  const { data, refetch } = useQuery({
    ...useOpcoesDoPainel(null),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
  return { dados: data?.minhas_cobrancas.proxima ?? null, atualizar: () => void refetch() }
}

export function usePainel() {
  const [mes, definirMes] = useState<string | null>(null)
  const consulta = useQuery({
    ...useOpcoesDoPainel(mes),
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    placeholderData: keepPreviousData,
  })
  // O que se faz nas outras telas muda o painel, e a aba fica montada: ele é consultado a cada vez que o
  // "Início" aparece. Um pedido em andamento, como o da abertura, é aproveitado, e não repetido.
  const { refetch } = consulta
  useFocusEffect(useCallback(() => void refetch({ cancelRefetch: false }), [refetch]))

  // O último painel recebido continua na tela quando o pedido de outro mês falha.
  const [ultimo, definirUltimo] = useState<DadosDoPainel>()
  if (consulta.data && consulta.data !== ultimo) definirUltimo(consulta.data)

  return {
    dados: consulta.data ?? ultimo,
    erro: consulta.error,
    atualizando: consulta.isRefetching,
    trocarMes: definirMes,
    atualizar: () => void consulta.refetch(),
  }
}

export type ConsultaDoPainel = ReturnType<typeof usePainel>
