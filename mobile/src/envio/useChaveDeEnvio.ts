// Quando a conexão cai depois de a API gravar, quem enviou vê um erro e tenta de novo. A chave diz à API que
// é o mesmo envio: ela devolve o registro já criado, em vez de criar outro (ADR-030).
import * as Crypto from 'expo-crypto'
import { useCallback, useRef } from 'react'

import { envioSemResposta, ErroDaApi } from '@/api/erros'

/** Vai no parâmetro `header` do pedido: o contrato só o aceita nas rotas protegidas da repetição. */
export interface CabecalhoDaChave {
  'Idempotency-Key': string
}

/** Uma recusa no envelope da API diz que nada foi gravado. Queda, 5xx e resposta sem envelope não dizem. */
function foiRecusado(erro: unknown): boolean {
  return (
    erro instanceof ErroDaApi &&
    erro.status >= 400 &&
    erro.status < 500 &&
    erro.codigo !== 'UNEXPECTED_RESPONSE'
  )
}

/**
 * Guarda a chave do envio, só em memória, enquanto não se sabe se ele foi gravado. A nova tentativa com o
 * mesmo `conteudo` repete a chave; sucesso, recusa ou mudança no conteúdo a trocam. O arquivo escolhido conta
 * pelo endereço da cópia, que é outro a cada escolha.
 */
export function useChaveDeEnvio() {
  const semResposta = useRef<{ conteudo: string; chave: string } | null>(null)

  return useCallback(
    async <T>(conteudo: unknown[], enviar: (cabecalho: CabecalhoDaChave) => Promise<T>): Promise<T> => {
      const texto = JSON.stringify(conteudo)
      const envio =
        semResposta.current?.conteudo === texto
          ? semResposta.current
          : { conteudo: texto, chave: Crypto.randomUUID() }
      semResposta.current = envio
      const soltar = () => {
        if (semResposta.current === envio) semResposta.current = null
      }
      try {
        const resposta = await enviar({ 'Idempotency-Key': envio.chave })
        soltar()
        return resposta
      } catch (erro) {
        if (foiRecusado(erro)) soltar()
        // Só aqui é verdade que tentar de novo não repete o envio: as outras escritas não têm chave.
        if (erro instanceof ErroDaApi && erro.codigo === 'NETWORK_ERROR') throw envioSemResposta()
        throw erro
      }
    },
    [],
  )
}
