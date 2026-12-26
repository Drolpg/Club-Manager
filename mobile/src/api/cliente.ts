// Clientes da API, tipados pelo contrato gerado (ADR-025). Nenhuma regra de negócio aqui: o app só chama
// e mostra.
import createClient from 'openapi-fetch'

import {
  erroDaResposta,
  erroDeRede,
  ErroDaApi,
  escritaSemResposta,
  podeTerSidoGravada,
  temEnvelope,
} from './erros'
import type { paths } from './esquema'

export type ClienteDaApi = ReturnType<typeof createClient<paths>>

export interface OpcoesDosClientes {
  endereco: string
  lerToken: () => string | null
  aoNaoAutenticado: () => void
  fetch?: (pedido: Request) => Promise<Response>
}

function lerJson(texto: string): unknown {
  try {
    return JSON.parse(texto)
  } catch {
    return undefined
  }
}

// Lê a resposta de uma escrita até o fim. Cortada no meio, em 5xx sem o envelope (a do proxy) ou em 2xx que
// não é JSON, ela não diz se a API gravou.
async function respostaDaEscrita(resposta: Response): Promise<Response | undefined> {
  if (resposta.status === 204) return undefined
  let texto: string
  try {
    texto = await resposta.text()
  } catch {
    throw escritaSemResposta()
  }
  const corpo = lerJson(texto)
  const desconhecida = resposta.ok
    ? texto !== '' && corpo === undefined
    : resposta.status >= 500 && !temEnvelope(corpo)
  if (desconhecida) throw escritaSemResposta()
  const { status, statusText, headers } = resposta
  // O corpo só se lê uma vez: quem vem depois recebe uma cópia.
  return new Response(texto || null, { status, statusText, headers })
}

// Duas instâncias: a aberta nunca manda o token (com o token, a API decide só por ele, e um token vencido
// recusaria até a marca); a logada manda o token e avisa a sessão a cada 401 (ADR-023).
export function criarClientes(opcoes: OpcoesDosClientes): { aberta: ClienteDaApi; logada: ClienteDaApi } {
  // "no-store" em todo pedido: no Android, o cliente HTTP do sistema guardaria a resposta num cache em disco,
  // que continua lá depois de sair; os dados da API ficam só em memória (RNF-17, ADR-025).
  const base = {
    baseUrl: opcoes.endereco,
    headers: { 'Cache-Control': 'no-store' },
    ...(opcoes.fetch ? { fetch: opcoes.fetch } : {}),
  }
  const aberta = createClient<paths>(base)
  const logada = createClient<paths>(base)
  const tokenDoPedido = new WeakMap<Request, string | null>()
  // O pedido muda no lugar, e a resposta da leitura segue como veio. No aparelho, a resposta do fetch do Expo
  // não é instância do Response global, e o openapi-fetch recusa devolvê-la: a da escrita vai numa cópia.
  logada.use({
    onRequest({ request }) {
      const token = opcoes.lerToken()
      tokenDoPedido.set(request, token)
      if (token) request.headers.set('Authorization', `Bearer ${token}`)
      return undefined
    },
    onResponse({ request, response }) {
      // A resposta de um pedido feito por outra sessão (a pessoa saiu ou outra entrou) não vale mais:
      // descartada, ela não repovoa o cache nem encerra a sessão nova.
      if (tokenDoPedido.get(request) !== opcoes.lerToken()) {
        throw new ErroDaApi(0, 'SESSAO_TROCADA', 'A sessão mudou durante o pedido.')
      }
      if (response.status === 401) opcoes.aoNaoAutenticado()
      return request.method === 'GET' ? undefined : respostaDaEscrita(response)
    },
    onError({ request, error }) {
      return request.method !== 'GET' && podeTerSidoGravada(error) ? escritaSemResposta() : undefined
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
