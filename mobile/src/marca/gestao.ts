// A configuração completa da marca e a sua escrita, para quem a administra (RF-169, RF-112).
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'

import { resultado } from '@/api/cliente'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'

import { CHAVE_DA_MARCA } from './ProvedorDeMarca'

export type ConfiguracaoDaMarca = components['schemas']['MarcaConfiguracaoSaida']
export type DadosDaMarca = components['schemas']['AtualizarMarcaEntradaRequest']

// A mesma consulta pública do ProvedorDeMarca: a tela lê o cache dele, sem guardar uma segunda cópia.
export function useConfiguracaoDaMarca() {
  const api = useApi()
  return useQuery({
    queryKey: CHAVE_DA_MARCA,
    queryFn: () => resultado(api.aberta.GET('/api/v1/marca/')),
  })
}

export function useSalvarMarca() {
  const api = useApi()
  const cliente = useQueryClient()
  return useCallback(
    async (dados: DadosDaMarca) => {
      const salva = await resultado(api.logada.PUT('/api/v1/marca/', { body: dados }))
      // Uma releitura em voo traria a marca antiga por cima da resposta.
      await cliente.cancelQueries({ queryKey: CHAVE_DA_MARCA })
      cliente.setQueryData(CHAVE_DA_MARCA, salva)
      void cliente.invalidateQueries({ queryKey: CHAVE_DA_MARCA })
    },
    [api, cliente],
  )
}
