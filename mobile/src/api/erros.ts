// Erro devolvido pela API no envelope de sempre, {"error": {"code", "message", "details"}}.
// O código é estável.
export class ErroDaApi extends Error {
  readonly status: number
  readonly codigo: string
  readonly detalhes: unknown

  constructor(status: number, codigo: string, mensagem: string, detalhes: unknown = null) {
    super(mensagem)
    this.name = 'ErroDaApi'
    this.status = status
    this.codigo = codigo
    this.detalhes = detalhes
  }
}

function envelope(corpo: unknown): { code: string; message: string; details: unknown } | null {
  if (typeof corpo !== 'object' || corpo === null || !('error' in corpo)) return null
  const erro = (corpo as { error: unknown }).error
  if (typeof erro !== 'object' || erro === null || !('code' in erro) || !('message' in erro)) return null
  const { code, message, details } = erro as { code: unknown; message: unknown; details?: unknown }
  return { code: String(code), message: String(message), details: details ?? null }
}

export function erroDaResposta(status: number, corpo: unknown): ErroDaApi {
  const conteudo = envelope(corpo)
  if (!conteudo) {
    return new ErroDaApi(status, 'UNEXPECTED_RESPONSE', 'A API devolveu uma resposta inesperada.')
  }
  return new ErroDaApi(status, conteudo.code, conteudo.message, conteudo.details)
}

export function erroDeRede(): ErroDaApi {
  return new ErroDaApi(0, 'NETWORK_ERROR', 'Não foi possível falar com a API.')
}

// O pedido chegou a sair, e a resposta não veio. Na falha ao conectar, nada saiu do aparelho.
const SEM_RESPOSTA = /time[d ]*out|unexpected end of stream|connection (reset|abort)|broken pipe/i
const SEM_CONEXAO = /failed to connect|unable to resolve host/i

/** Se uma escrita que falhou com este erro pode, mesmo assim, ter sido gravada. */
export function podeTerSidoGravada(erro: unknown): boolean {
  const texto = erro instanceof Error ? erro.message : String(erro)
  return SEM_RESPOSTA.test(texto) && !SEM_CONEXAO.test(texto)
}

/** A escrita sem chave que ficou sem resposta: ninguém sabe se foi gravada, e repetir pode duplicar. */
export function escritaSemResposta(): ErroDaApi {
  return new ErroDaApi(0, 'ESCRITA_SEM_RESPOSTA', 'A API não respondeu à escrita.')
}

/** O arquivo escolhido saiu do aparelho antes do envio: nada chegou a ser enviado. */
export function arquivoSumiu(): ErroDaApi {
  return new ErroDaApi(0, 'ARQUIVO_SUMIU', 'O arquivo escolhido não está mais no aparelho.')
}

/** A queda num envio com chave: ele pode ter sido gravado, e tentar de novo não o repete (ADR-030). */
export function envioSemResposta(): ErroDaApi {
  return new ErroDaApi(0, 'ENVIO_SEM_RESPOSTA', 'A API não respondeu ao envio.')
}
