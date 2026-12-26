// O login do Google aparece só com o client id informado pela API (como no site) e o Google no aparelho. A
// mesma condição vale para a entrada e para o cadastro.
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'

import { resultado } from '@/api/cliente'
import { useApi } from '@/api/ProvedorDaApi'
import * as google from '@/sessao/google'

export function useGoogleDisponivel(): boolean {
  const api = useApi()
  const configuracao = useQuery({
    queryKey: ['configuracao'],
    queryFn: () => resultado(api.aberta.GET('/api/v1/acesso/configuracao/')),
  })
  const clientIdDoGoogle = configuracao.data?.google_client_id ?? null
  const [noAparelho, definirNoAparelho] = useState(false)

  useEffect(() => {
    if (!clientIdDoGoogle) return
    google.configurar(clientIdDoGoogle)
    void google.disponivel().then(definirNoAparelho)
  }, [clientIdDoGoogle])

  return Boolean(clientIdDoGoogle) && noAparelho
}
