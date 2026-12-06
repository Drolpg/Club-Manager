// Clientes da API, tipados pelo contrato gerado (ADR-025). Nenhuma regra de negócio aqui: o app só chama
// e mostra.
import createClient from 'openapi-fetch'

import { erroDaResposta, erroDeRede, ErroDaApi } from './erros'
import type { paths } from './esquema'

export type ClienteDaApi = ReturnType<typeof createClient<paths>>

export interface OpcoesDosClientes {
  endereco: string
  lerToken: () => string | null
  aoNaoAutenticado: () => void
  fetch?: (pedido: Request) => Promise<Response>
}

// Duas instâncias: a aberta nunca manda o token (com o token, a API decide só por ele, e um token vencido
// recusaria até a marca); a logada manda o token e avisa a sessão a cada 401 (ADR-023).
export function criarClientes(opcoes: OpcoesDosClientes): { aberta: ClienteDaApi; logada: ClienteDaApi } {
  const base = { baseUrl: opcoes.endereco, ...(opcoes.fetch ? { fetch: opcoes.fetch } : {}) }
  const aberta = createClient<paths>(base)
  const logada = createClient<paths>(base)
  logada.use({
    onRequest({ request }) {
      const token = opcoes.lerToken()
      if (token) request.headers.set('Authorization', `Bearer ${token}`)
      return request
    },
    onResponse({ response }) {
      if (response.status === 401) opcoes.aoNaoAutenticado()
      return response
    },
  })
  return { aberta, logada }
}

type RespostaDoCliente<T> = { data?: T; error?: unknown; response: Response }

// Espera o pedido e devolve os dados, ou lança ErroDaApi (com o código da API, ou de rede).
export async function resultado<T>(pedido: Promise<RespostaDoCliente<T>>): Promise<T> {
  let resposta: RespostaDoCliente<T>
  try {
    resposta = await pedido
  } catch (erro) {
    if (erro instanceof ErroDaApi) throw erro
    throw erroDeRede()
  }
  if (resposta.response.ok) return resposta.data as T
  throw erroDaResposta(resposta.response.status, resposta.error)
}
