// Os comandos dos eventos: o app envia o que foi preenchido, e a API confere quem pode, a situação e os
// campos (RNF-16). Depois de cada um, o que ele muda é consultado de novo.
import { useMutation, useQueryClient } from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import { useApi } from '@/api/ProvedorDaApi'

import {
  aoRecusarAcessoEventos,
  chaveDoDetalheDoEvento,
  chaveDoHistoricoDoEvento,
  type DetalheDoEvento,
} from './consultas'

export type RespostaDePresenca = 'VOU' | 'NAO_VOU'

/** "Vou" ou "Não vou" (RF-129): o quadro devolvido entra no detalhe, e o histórico é consultado de novo. */
export function useResponderPresenca(eventoId: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (resposta: RespostaDePresenca) =>
      resultado(
        api.logada.POST('/api/v1/eventos/{evento_id}/presenca/', {
          params: { path: { evento_id: eventoId } },
          body: { resposta },
        }),
      ),
    onSuccess: (presencas) => {
      cliente.setQueryData<DetalheDoEvento>(chaveDoDetalheDoEvento(eventoId), (atual) =>
        atual ? { ...atual, presencas } : atual,
      )
      void cliente.invalidateQueries({ queryKey: chaveDoHistoricoDoEvento(eventoId) })
    },
    onError: (erro) => aoRecusarAcessoEventos(cliente, erro),
  })
}

