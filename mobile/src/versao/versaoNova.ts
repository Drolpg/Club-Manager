// Se há versão mais nova do aplicativo. Quem decide é a API; o app só informa o código que tem (RN-055), e
// uma falha na consulta não aparece para a pessoa (RNF-31).
import { useQuery } from '@tanstack/react-query'
import Constants from 'expo-constants'
import * as Linking from 'expo-linking'
import { useCallback, useEffect, useState } from 'react'

import { resultado } from '@/api/cliente'
import { useApi } from '@/api/ProvedorDaApi'
import { gravarVersaoAdiada, lerVersaoAdiada } from '@/sessao/armazenamento'

const UMA_HORA = 60 * 60 * 1000

export interface VersaoNova {
  versao: string
  codigo: number
}

/** A versão a oferecer, ou nada: sem rede, com erro, numa API antiga ou já na versão atual. */
export function useVersaoNova(): VersaoNova | null {
  const api = useApi()
  // O código que o build gravou no app. Sem ele, não há o que comparar.
  const codigo = Constants.expoConfig?.android?.versionCode
  const { data } = useQuery({
    queryKey: ['aplicativo', 'versao-atual', codigo],
    queryFn: () =>
      resultado(api.logada.GET('/api/v1/aplicativo/versao-atual/', { params: { query: { codigo } } })),
    enabled: codigo !== undefined,
    retry: false,
    staleTime: UMA_HORA,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  })
  return data?.atualizar && data.versao ? data.versao : null
}

/** O adiamento do aviso do "Início", que vale até a próxima versão. Indefinido enquanto o aparelho é lido. */
export function useVersaoAdiada() {
  const [adiada, definirAdiada] = useState<number>()
  useEffect(() => {
    let montado = true
    void lerVersaoAdiada().then((codigo) => {
      if (montado) definirAdiada(codigo ?? 0)
    })
    return () => {
      montado = false
    }
  }, [])
  const adiar = useCallback((codigo: number) => {
    definirAdiada(codigo)
    // Sem conseguir guardar, o aviso só volta na próxima abertura.
    gravarVersaoAdiada(codigo).catch(() => undefined)
  }, [])
  return { adiada, adiar }
}

/** Abre no navegador a página do site, no endereço do build: nada da resposta decide para onde ele vai. */
export function usePaginaDoAplicativo() {
  const { endereco } = useApi()
  const [falhou, definirFalhou] = useState(false)
  const abrir = useCallback(async () => {
    try {
      await Linking.openURL(`${endereco.replace(/\/+$/, '')}/aplicativo`)
      definirFalhou(false)
    } catch {
      definirFalhou(true)
    }
  }, [endereco])
  return { abrir, falhou }
}
