// Quando a conexão cai depois de a API gravar, quem enviou vê um erro e tenta de novo. A chave diz à API que
// é o mesmo envio: ela devolve o registro já criado, em vez de criar outro (ADR-030).

import { ApiError } from './client'

export interface GuardadorDeChave {
  /**
   * Envia com a chave do `conteudo`: a do envio anterior, se ele ficou sem resposta clara e o conteúdo é o
   * mesmo, ou uma nova. Um arquivo conta pelo objeto escolhido: escolher de novo é outro conteúdo.
   */
  enviar<T>(conteudo: unknown[], enviar: (chave: string) => Promise<T>): Promise<T>
}

/** Um UUID versão 4. O `crypto.randomUUID` do navegador só existe em HTTPS ou no localhost. */
function novaChave(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const texto = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return texto.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')
}

/** Uma recusa no envelope da API diz que nada foi gravado. Queda, 5xx e resposta sem envelope não dizem. */
function foiRecusado(erro: unknown): boolean {
  return (
    erro instanceof ApiError && erro.status >= 400 && erro.status < 500 && erro.code !== 'UNEXPECTED_RESPONSE'
  )
}

const saoIguais = (um: unknown[], outro: unknown[]) =>
  um.length === outro.length && um.every((parte, posicao) => Object.is(parte, outro[posicao]))

/** A chave fica só em memória, uma por formulário, e nunca vai para o endereço, o console ou o navegador. */
export function criarGuardador(): GuardadorDeChave {
  let semResposta: { conteudo: unknown[]; chave: string } | null = null

  return {
    async enviar(conteudo, enviar) {
      const envio =
        semResposta && saoIguais(semResposta.conteudo, conteudo)
          ? semResposta
          : { conteudo, chave: novaChave() }
      semResposta = envio
      const soltar = () => {
        if (semResposta === envio) semResposta = null
      }
      try {
        const resposta = await enviar(envio.chave)
        soltar()
        return resposta
      } catch (erro) {
        if (foiRecusado(erro)) soltar()
        // Só aqui é verdade que tentar de novo não repete o envio: as outras escritas não têm chave.
        if (erro instanceof ApiError && erro.code === 'NETWORK_ERROR') {
          throw new ApiError(0, 'ENVIO_SEM_RESPOSTA', 'A API não respondeu ao envio.')
        }
        throw erro
      }
    },
  }
}
