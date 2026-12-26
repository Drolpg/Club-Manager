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

/** Se quem respondeu foi a API, e não um proxy no caminho. */
export function temEnvelope(corpo: unknown): boolean {
  return envelope(corpo) !== null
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

// O fetch do Expo põe isto na frente da falha do cliente HTTP do sistema. O que falha antes, no próprio app
// (o arquivo que sumiu, por exemplo), não leva a frase.
const FALHA_DO_SISTEMA = /^fetch failed: /
// As falhas de antes de o pedido sair: endereço, conexão e certificado. Só elas são listadas, porque as de
// depois são muitas e mudam com a versão do cliente: na dúvida, o app avisa.
const NAO_SAIU = new RegExp(
  [
    'ConnectException',
    'NoRouteToHostException',
    'UnknownHostException',
    'UnknownServiceException',
    'SSLHandshakeException',
    'SSLPeerUnverifiedException',
    'failed to connect to',
  ].join('|'),
  'i',
)

/** Se uma escrita que falhou com este erro pode, mesmo assim, ter sido gravada. */
export function podeTerSidoGravada(erro: unknown): boolean {
  const texto = erro instanceof Error ? erro.message : String(erro)
  return FALHA_DO_SISTEMA.test(texto) && !NAO_SAIU.test(texto)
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
