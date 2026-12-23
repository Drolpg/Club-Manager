// A cotação do gasto vai antes do pedido, numa rota própria, e o id dela fica em memória amarrado ao arquivo
// escolhido: uma nova tentativa com o mesmo arquivo não a envia de novo (RF-170).
import { useRef } from 'react'

import { resultado } from '@/api/cliente'
import { useApi } from '@/api/ProvedorDaApi'
import { parteDoComprovante, type ComprovanteEscolhido } from '@/arquivos/comprovantes'
import { useChaveDeEnvio } from '@/envio/useChaveDeEnvio'

import type { EscolhaDoComprovante } from './EscolhaDeComprovante'

export function useCotacaoDoGasto(escolha: EscolhaDoComprovante): () => Promise<string | null> {
  const api = useApi()
  const comChave = useChaveDeEnvio()
  // Cada escolha (tirar, trocar, escolher de novo) cria um objeto novo: a cotação aceita vale só para ele.
  const aceita = useRef<{ comprovante: ComprovanteEscolhido; id: string } | null>(null)

  return async () => {
    const comprovante = escolha.comprovante
    if (!comprovante) return null
    if (aceita.current?.comprovante === comprovante) return aceita.current.id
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
  }
}
