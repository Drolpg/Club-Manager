// A cotação do gasto vai antes do pedido, numa rota própria, e o id dela fica em memória amarrado ao arquivo
// escolhido: uma nova tentativa com o mesmo arquivo não a envia de novo (RF-170).
import { useEffect, useRef } from 'react'

import { resultado } from '@/api/cliente'
import { useApi } from '@/api/ProvedorDaApi'
import { parteDoComprovante, type ComprovanteEscolhido } from '@/arquivos/comprovantes'
import { useAvisarPedidoNaoEnviado } from '@/envio/descarte'
import { useChaveDeEnvio } from '@/envio/useChaveDeEnvio'

import type { EscolhaDoComprovante } from './EscolhaDeComprovante'

export function useCotacaoDoGasto(escolha: EscolhaDoComprovante): () => Promise<string | null> {
  const api = useApi()
  const comChave = useChaveDeEnvio()
  // Cada escolha (tirar, trocar, escolher de novo) cria um objeto novo: a cotação aceita vale só para ele.
  const aceita = useRef<{ comprovante: ComprovanteEscolhido; id: string } | null>(null)

  // Quem sai enquanto o arquivo sobe desiste do pedido, que viria depois: a pessoa precisa saber disso.
  const avisar = useAvisarPedidoNaoEnviado()
  const subindo = useRef(false)
  useEffect(
    () => () => {
      if (subindo.current) avisar()
    },
    [avisar],
  )

  return async () => {
    const comprovante = escolha.comprovante
    if (!comprovante) return null
    if (aceita.current?.comprovante === comprovante) return aceita.current.id
    subindo.current = true
    try {
      const cotacao = await comChave(['cotacao', comprovante], (header) =>
        resultado(
          api.logada.POST('/api/v1/financeiro/cotacoes/', {
            params: { header },
            body: { arquivo: '' },
            bodySerializer: () => {
              const dados = new FormData()
              dados.append('arquivo', parteDoComprovante(comprovante) as unknown as Blob)
              return dados
            },
          }),
        ),
      )
      aceita.current = { comprovante, id: cotacao.id }
      return cotacao.id
    } finally {
      subindo.current = false
    }
  }
}
