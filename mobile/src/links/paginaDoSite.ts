import * as Linking from 'expo-linking'
import { useCallback, useState } from 'react'

import { useApi } from '@/api/ProvedorDaApi'

/** Abre no navegador uma página do site, no endereço do build: nada de uma resposta decide para onde ele vai. */
export function usePaginaDoSite(caminho: `/${string}`) {
  const { endereco } = useApi()
  const [falhou, definirFalhou] = useState(false)
  const abrir = useCallback(async () => {
    try {
      await Linking.openURL(`${endereco.replace(/\/+$/, '')}${caminho}`)
      definirFalhou(false)
    } catch {
      definirFalhou(true)
    }
  }, [caminho, endereco])
  return { abrir, falhou }
}
