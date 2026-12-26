// Fronteira falsa da API: respostas por "MÉTODO caminho", com cada pedido registrado (inclusive o corpo).
export type PedidoRegistrado = { rota: string; autorizacao: string | null; corpo: unknown }
export type Responder = (pedido: Request) => Response | Promise<Response>

export function json(status: number, corpo: unknown): Response {
  return new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } })
}

export const semConteudo = () => new Response(null, { status: 204 })

export function erroDaApi(
  status: number,
  codigo: string,
  mensagem = 'mensagem da API',
  detalhes: unknown = null,
) {
  return () => json(status, { error: { code: codigo, message: mensagem, details: detalhes } })
}

export function apiFalsa(rotas: Record<string, Responder> = {}) {
  const pedidos: PedidoRegistrado[] = []
  let semRede = false
  const fetch = jest.fn(async (pedido: Request) => {
    const rota = `${pedido.method} ${new URL(pedido.url).pathname}`
    const texto = pedido.method === 'GET' ? '' : await pedido.clone().text()
    const corpo = texto ? JSON.parse(texto) : null
    pedidos.push({ rota, autorizacao: pedido.headers.get('Authorization'), corpo })
    const responder = rotas[rota]
    if (semRede || !responder) throw new TypeError('Network request failed')
    return responder(pedido)
  })
  return {
    fetch,
    pedidos,
    rotas,
    desligarRede: () => (semRede = true),
    ligarRede: () => (semRede = false),
  }
}

export const USUARIO_A = {
  id: '0190a0b0-0000-7000-8000-0000000000a1',
  nome: 'Ana Diretora',
  nome_de_usuario: 'ana',
  email: 'ana@example.org',
  admin: false,
  situacao: 'ATIVO',
  tem_cargo: false,
}

export const USUARIO_B = {
  ...USUARIO_A,
  id: '0190a0b0-0000-7000-8000-0000000000b2',
  nome: 'Bruno',
  nome_de_usuario: 'bruno',
  email: 'bruno@example.org',
}

export const SESSAO = {
  id: '0190a0b0-0000-7000-8000-0000000000c3',
  plataforma: 'ANDROID',
  modelo: 'Pixel 8',
  criada_em: '2026-12-06T12:00:00Z',
  ultimo_uso_em: '2026-12-06T12:00:00Z',
  atual: true,
}

export function respostaDeLogin(usuario = USUARIO_A, token = 'cma_token_novo') {
  return () => json(200, { token_de_acesso: token, sessao: SESSAO, usuario })
}

export function sessaoAtual(usuario = USUARIO_A) {
  return () => json(200, { usuario, sessao: SESSAO })
}
