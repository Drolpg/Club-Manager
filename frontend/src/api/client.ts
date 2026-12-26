// Cliente da API única (RNF-01). Nenhuma regra de negócio mora aqui: o site só chama e mostra.

import type { GuardadorDeChave } from './chaveDeEnvio'

const BASE_URL = '/api/v1'
const CABECALHO_DA_CHAVE = 'Idempotency-Key'

interface ErrorEnvelope {
  error: { code: string; message: string; details: unknown }
}

/** Erro devolvido pela API. O `code` é estável e pode ser usado para decidir o que mostrar. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details: unknown
  /** O envio levava chave: repetir é seguro, mesmo sem saber se ele foi gravado (ADR-030). */
  readonly comChave: boolean

  constructor(status: number, code: string, message: string, details: unknown = null, comChave = false) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
    this.comChave = comChave
  }
}

/**
 * Só a recusa da própria API, no envelope dela, prova que este pedido não foi gravado. Queda, 5xx e resposta
 * sem envelope não provam. Um pedido igual, enviado antes pelo próprio navegador, pode ter sido gravado.
 */
export function recusouOPedido(erro: unknown): boolean {
  return (
    erro instanceof ApiError &&
    erro.status >= 400 &&
    erro.status < 500 &&
    erro.code !== 'UNEXPECTED_RESPONSE'
  )
}

function isErrorEnvelope(body: unknown): body is ErrorEnvelope {
  if (typeof body !== 'object' || body === null || !('error' in body)) return false
  const error = (body as { error: unknown }).error
  return typeof error === 'object' && error !== null && 'code' in error && 'message' in error
}

/** O corpo lido, ou `undefined` se ele não é JSON ou chegou cortado. */
async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    return undefined
  }
}

// A API exige o token CSRF em toda escrita (ADR-008). Ele vem num cookie que o site pode ler.
function csrfToken(): string {
  const achado = document.cookie.split('; ').find((parte) => parte.startsWith('csrftoken='))
  return achado ? decodeURIComponent(achado.slice('csrftoken='.length)) : ''
}

/** O cookie CSRF de agora. A API o troca a cada entrada, em qualquer aba. */
export const tokenDaSessao = csrfToken

let tokenDaPessoa: string | null = null
let conferirAPessoa: (() => Promise<boolean>) | null = null

/**
 * Prende os pedidos desta aba à pessoa que está na tela, pelo cookie de quando a API disse quem era. Se outra
 * entra em outra aba, o cookie passa a ser outro: o pedido espera a conferência e, se já partiu, leva o token
 * antigo, que a API recusa. Com `null`, ninguém está na tela, e vale o cookie de agora.
 */
export function prenderAPessoa(token: string | null): void {
  tokenDaPessoa = token || null
}

/** Quem confere se a pessoa da tela ainda é a da sessão. Devolve como parar. */
export function aoDuvidarDaPessoa(conferir: () => Promise<boolean>): () => void {
  conferirAPessoa = conferir
  return () => {
    if (conferirAPessoa === conferir) conferirAPessoa = null
  }
}

const cookieMudou = () => tokenDaPessoa !== null && csrfToken() !== tokenDaPessoa

async function esperarConferencia(): Promise<void> {
  if (!cookieMudou() || !conferirAPessoa) return
  let mesma: boolean
  try {
    mesma = await conferirAPessoa()
  } catch (falha) {
    if (!(falha instanceof ApiError)) throw falha
    // O pedido nem saiu daqui: repetir é seguro.
    throw new ApiError(falha.status, falha.code, falha.message, falha.details, true)
  }
  if (!mesma) throw new ApiError(0, 'OUTRA_PESSOA', 'Outra conta entrou neste navegador.', null, true)
}

let avisarFimDaSessao: (() => void) | null = null

/** Avisa quando a API diz que não há mais sessão. Devolve como parar de ouvir. */
export function aoFimDaSessao(avisar: () => void): () => void {
  avisarFimDaSessao = avisar
  return () => {
    if (avisarFimDaSessao === avisar) avisarFimDaSessao = null
  }
}

/** Quanto se espera pela resposta. O envio com arquivo tem de caber numa internet de celular ruim. */
const PRAZO_MS = 60_000
const PRAZO_COM_ARQUIVO_MS = 150_000

const temArquivo = (corpo: BodyInit | undefined) =>
  corpo instanceof FormData && [...corpo.values()].some((valor) => valor instanceof Blob)

/** O prazo acabou. A escrita sem chave pode ter sido gravada, e quem a mandou precisa saber disso. */
function prazoEsgotado(method: string, comChave: boolean): ApiError {
  const semSaber = method !== 'GET' && !comChave
  const code = semSaber ? 'ACAO_SEM_RESPOSTA' : 'NETWORK_ERROR'
  return new ApiError(0, code, 'A API não respondeu no prazo.', null, comChave)
}

async function executeFetch<T>(
  method: string,
  path: string,
  bodyInit: BodyInit | undefined,
  headers: Record<string, string>,
): Promise<T> {
  const comChave = CABECALHO_DA_CHAVE in headers
  const prazo = AbortSignal.timeout(temArquivo(bodyInit) ? PRAZO_COM_ARQUIVO_MS : PRAZO_MS)
  let response: Response
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      credentials: 'same-origin',
      body: bodyInit,
      signal: prazo,
    })
  } catch {
    if (prazo.aborted) throw prazoEsgotado(method, comChave)
    throw new ApiError(0, 'NETWORK_ERROR', 'Não foi possível falar com a API.', null, comChave)
  }

  const data = response.status === 204 ? null : await readJson(response)
  // O prazo também vale para o corpo, que pode parar de chegar no meio.
  if (data === undefined && prazo.aborted) throw prazoEsgotado(method, comChave)
  // Num envio com chave, o sucesso que chega cortado conta como queda: a nova tentativa recebe o registro.
  if (response.ok && data === undefined && comChave) {
    throw new ApiError(0, 'NETWORK_ERROR', 'A resposta da API chegou incompleta.', null, comChave)
  }
  if (response.ok) return (data ?? null) as T

  if (isErrorEnvelope(data)) {
    const { code, message, details } = data.error
    if (response.status === 401 && code === 'NOT_AUTHENTICATED') avisarFimDaSessao?.()
    // Outra pessoa entrou com este pedido já a caminho. A API o recusou, e a tela precisa mudar.
    if (code === 'CSRF_FAILED' && cookieMudou()) conferirAPessoa?.().catch(() => undefined)
    throw new ApiError(response.status, code, message, details, comChave)
  }
  throw new ApiError(
    response.status,
    'UNEXPECTED_RESPONSE',
    'A API devolveu uma resposta inesperada.',
    null,
    comChave,
  )
}

const CONSULTA_DA_SESSAO = '/acesso/sessao/'
let consultaDaSessao: Promise<unknown> | null = null

/**
 * A consulta da sessão, que também entrega o cookie. Enquanto ele não existe, só uma corre por vez: cada
 * resposta traz um cookie diferente, e a segunda trocaria o da primeira no meio de um envio.
 */
export function consultarSessao<T>(): Promise<T> {
  if (consultaDaSessao && !csrfToken()) return consultaDaSessao as Promise<T>
  // Direto, sem a conferência da pessoa: é esta consulta que a responde.
  const consulta = executeFetch<T>('GET', CONSULTA_DA_SESSAO, undefined, { Accept: 'application/json' })
  const terminar = () => {
    if (consultaDaSessao === consulta) consultaDaSessao = null
  }
  consultaDaSessao = consulta
  consulta.then(terminar, terminar)
  return consulta
}

/** No navegador que nunca abriu o site, a escrita espera a consulta da sessão, que traz o cookie. */
async function esperarCookie(): Promise<void> {
  if (csrfToken()) return
  try {
    await consultarSessao()
  } catch (falha) {
    if (!(falha instanceof ApiError)) throw falha
    // A escrita nem saiu daqui: repetir é seguro.
    throw new ApiError(falha.status, falha.code, falha.message, falha.details, true)
  }
}

const cabecalhoDaChave = (chave?: string): Record<string, string> =>
  chave ? { [CABECALHO_DA_CHAVE]: chave } : {}

async function request<T>(method: string, path: string, body?: unknown, chave?: string): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json', ...cabecalhoDaChave(chave) }
  await esperarConferencia()
  if (method !== 'GET') {
    await esperarCookie()
    headers['X-CSRFToken'] = tokenDaPessoa ?? csrfToken()
    headers['Content-Type'] = 'application/json'
  }
  return executeFetch<T>(method, path, body === undefined ? undefined : JSON.stringify(body), headers)
}

function resumirFormData(formData: FormData): string {
  const entradas = Array.from(formData.entries(), ([chave, valor]) => [
    chave,
    valor instanceof File ? valor.name : String(valor),
  ])
  return JSON.stringify(Object.fromEntries(entradas))
}

export const apiGet = <T>(path: string) => request<T>('GET', path)
export const apiPost = <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {})
export const apiPut = <T>(path: string, body?: unknown) => request<T>('PUT', path, body ?? {})
export const apiDelete = <T>(path: string) => request<T>('DELETE', path)

async function requestForm<T>(path: string, formData: FormData, chave?: string): Promise<T> {
  Object.defineProperty(formData, 'toString', { value: () => resumirFormData(formData), configurable: true })
  await esperarConferencia()
  await esperarCookie()
  return executeFetch<T>('POST', path, formData, {
    Accept: 'application/json',
    'X-CSRFToken': tokenDaPessoa ?? csrfToken(),
    ...cabecalhoDaChave(chave),
  })
}

export const apiPostForm = <T>(path: string, formData: FormData) => requestForm<T>(path, formData)

/**
 * O `POST` das rotas que a API protege da repetição (ADR-030). O que conta como o mesmo envio é o caminho e o
 * corpo.
 */
export const apiPostComChave = <T>(guardador: GuardadorDeChave, path: string, body: unknown = {}) =>
  guardador.enviar([path, JSON.stringify(body)], (chave) => request<T>('POST', path, body, chave))

/**
 * O mesmo, nas rotas que mudam algo que já existe: só o último envio sem resposta guarda a chave. Se A e B
 * caem depois de gravados, a chave de A devolveria a resposta antiga, e a API ficaria com B. O `contexto`
 * entra na comparação, para a rota cujo efeito depende de mais do que o corpo.
 */
export const apiPostDeMudanca = <T>(
  guardador: GuardadorDeChave,
  path: string,
  body: unknown,
  contexto: unknown[] = [],
) =>
  guardador.enviar(
    [path, JSON.stringify(body), ...contexto],
    (chave) => request<T>('POST', path, body, chave),
    true,
  )

/** Com `soOUltimo`, vale para o formulário a regra de `apiPostDeMudanca`. */
export const apiPostFormComChave = <T>(
  guardador: GuardadorDeChave,
  path: string,
  formData: FormData,
  soOUltimo = false,
) =>
  guardador.enviar(
    [path, ...Array.from(formData.entries()).flat()],
    (chave) => requestForm<T>(path, formData, chave),
    soOUltimo,
  )
