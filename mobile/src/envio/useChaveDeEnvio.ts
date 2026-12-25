// Quando a conexão cai depois de a API gravar, quem enviou vê um erro e tenta de novo. A chave diz à API que
// é o mesmo envio: ela devolve o registro já criado, em vez de criar outro (ADR-030).
import * as Crypto from 'expo-crypto'
import { useMemo, useRef } from 'react'

import { envioSemResposta, ErroDaApi } from '@/api/erros'

/** Vai no parâmetro `header` do pedido: o contrato só o aceita nas rotas protegidas da repetição. */
export interface CabecalhoDaChave {
  'Idempotency-Key': string
}

/** Sessão, permissão e limite: a API responde antes de olhar a chave. */
const ANTES_DA_CHAVE = [401, 403, 429]

/** A queda e o prazo estourado: com a chave, tentar de novo não repete o envio. */
const SEM_RESPOSTA = ['NETWORK_ERROR', 'ESCRITA_SEM_RESPOSTA']

/**
 * A recusa da própria rota, no envelope da API, diz que este conteúdo não foi gravado. Queda, 5xx, resposta
 * sem envelope e o que a API responde antes de olhar a chave não dizem.
 */
function foiRecusado(erro: unknown): boolean {
  return (
    erro instanceof ErroDaApi &&
    erro.status >= 400 &&
    erro.status < 500 &&
    !ANTES_DA_CHAVE.includes(erro.status) &&
    erro.codigo !== 'UNEXPECTED_RESPONSE'
  )
}

interface Envio {
  conteudo: string
  chave: string
  emCurso: number
}

/**
 * Guarda, só em memória, a chave de cada conteúdo que ainda não se sabe se foi gravado: quem muda um campo e
 * volta atrás repete a primeira. A recusa solta a do conteúdo recusado; o sucesso solta todas, porque o envio
 * do formulário terminou. O arquivo escolhido conta pelo endereço da cópia, que é outro a cada escolha.
 *
 * `soOUltimo` é para o que muda algo que já existe: o envio que fica sem resposta descarta os anteriores. Se
 * A e B foram gravados e a pessoa volta a A, a chave antiga traria a resposta guardada, e B continuaria
 * valendo.
 *
 * `esquecer` solta o que ficou sem resposta, quando outra ação aceita faz do reenvio um pedido novo. O envio
 * ainda em curso fica: se ele cair, a nova tentativa repete a chave dele.
 */
export function useChaveDeEnvio({ soOUltimo = false } = {}) {
  const semResposta = useRef<Envio[]>([])

  return useMemo(() => {
    const comChave = async <T>(
      conteudo: unknown[],
      enviar: (cabecalho: CabecalhoDaChave) => Promise<T>,
    ): Promise<T> => {
      const texto = JSON.stringify(conteudo)
      // O fim de um envio só mexe nos que já existiam quando ele saiu, e não num que começou depois.
      const anteriores = semResposta.current.filter((outro) => outro.conteudo !== texto)
      let envio = semResposta.current.find((outro) => outro.conteudo === texto)
      if (!envio) {
        envio = { conteudo: texto, chave: Crypto.randomUUID(), emCurso: 0 }
        semResposta.current.push(envio)
      }
      const soltar = (envios: Envio[]) => {
        semResposta.current = semResposta.current.filter((outro) => !envios.includes(outro))
      }
      envio.emCurso += 1
      try {
        const resposta = await enviar({ 'Idempotency-Key': envio.chave })
        soltar([...anteriores, envio])
        return resposta
      } catch (erro) {
        // Nada saiu do aparelho: as chaves ficam como estavam.
        if (erro instanceof ErroDaApi && erro.codigo === 'ARQUIVO_SUMIU') throw erro
        if (foiRecusado(erro)) soltar([envio])
        else if (soOUltimo) soltar(anteriores)
        // Só aqui é verdade que tentar de novo não repete o envio: as outras escritas não têm chave.
        if (erro instanceof ErroDaApi && SEM_RESPOSTA.includes(erro.codigo)) throw envioSemResposta()
        throw erro
      } finally {
        envio.emCurso -= 1
      }
    }
    const esquecer = () => {
      semResposta.current = semResposta.current.filter((envio) => envio.emCurso > 0)
    }
    return Object.assign(comChave, { esquecer })
  }, [soOUltimo])
}
