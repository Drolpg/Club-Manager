// Quando a conexão cai depois de a API gravar, quem enviou vê um erro e tenta de novo. A chave diz à API que
// é o mesmo envio: ela devolve o registro já criado, em vez de criar outro (ADR-030).

import { ApiError } from './client'

export interface GuardadorDeChave {
  /**
   * Envia com a chave do `conteudo`: a de um envio anterior igual que ficou sem resposta clara, ou uma nova.
   * Um arquivo conta pelo objeto escolhido: escolher de novo é outro conteúdo.
   * Com `soOUltimo`, o envio que fica sem resposta clara descarta as chaves dos anteriores.
   */
  enviar<T>(conteudo: unknown[], enviar: (chave: string) => Promise<T>, soOUltimo?: boolean): Promise<T>
  /**
   * Solta o que ficou sem resposta, quando outra ação aceita faz do reenvio um pedido novo. O envio ainda em
   * curso fica: se ele cair, a nova tentativa repete a chave dele.
   */
  esquecer(): void
}

/** Um UUID versão 4. O `crypto.randomUUID` do navegador só existe em HTTPS ou no localhost. */
function novaChave(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const texto = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return texto.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')
}

/** Sessão, CSRF, permissão e limite: a API responde antes de olhar a chave. */
const ANTES_DA_CHAVE = [401, 403, 429]

/**
 * A recusa da própria rota, no envelope da API, diz que este conteúdo não foi gravado. Queda, 5xx, resposta
 * sem envelope e o que a API responde antes de olhar a chave não dizem.
 */
function foiRecusado(erro: unknown): boolean {
  return (
    erro instanceof ApiError &&
    erro.status >= 400 &&
    erro.status < 500 &&
    !ANTES_DA_CHAVE.includes(erro.status) &&
    erro.code !== 'UNEXPECTED_RESPONSE'
  )
}

const saoIguais = (um: unknown[], outro: unknown[]) =>
  um.length === outro.length && um.every((parte, posicao) => Object.is(parte, outro[posicao]))

/**
 * As chaves de um formulário, uma por conteúdo sem resposta clara: quem muda um campo e volta atrás repete a
 * primeira. Ficam só em memória, e nunca vão para o endereço, o console ou o navegador.
 */
export function criarGuardador(): GuardadorDeChave {
  let semResposta: { conteudo: unknown[]; chave: string; emCurso: number }[] = []

  return {
    async enviar(conteudo, enviar, soOUltimo = false) {
      let envio = semResposta.find((anterior) => saoIguais(anterior.conteudo, conteudo))
      if (!envio) {
        envio = { conteudo, chave: novaChave(), emCurso: 0 }
        semResposta.push(envio)
      }
      envio.emCurso += 1
      try {
        const resposta = await enviar(envio.chave)
        // O envio deste formulário terminou: um igual, feito depois, é outro registro.
        semResposta = []
        return resposta
      } catch (erro) {
        if (foiRecusado(erro)) semResposta = semResposta.filter((outro) => outro !== envio)
        else if (soOUltimo) semResposta = [envio]
        // Só aqui é verdade que tentar de novo não repete o envio: as outras escritas não têm chave.
        if (erro instanceof ApiError && erro.code === 'NETWORK_ERROR') {
          throw new ApiError(0, 'ENVIO_SEM_RESPOSTA', 'A API não respondeu ao envio.')
        }
        throw erro
      } finally {
        envio.emCurso -= 1
      }
    },
    esquecer() {
      semResposta = semResposta.filter((envio) => envio.emCurso > 0)
    },
  }
}
