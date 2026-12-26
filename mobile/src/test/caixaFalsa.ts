// Rotas falsas da caixa de notificações, para pôr no mapa da apiFalsa de cada teste: guardam o estado (lidas
// e não lidas) e respondem como a API, com a página pelo cursor `antes` e o `limite`.
import { json, type Responder } from './apiFalsa'

export interface ItemDaCaixa {
  id: string
  tipo: string
  pede_acao: boolean
  titulo: string
  texto: string
  item_tipo: string
  item_id: string
  caminho: string
  criada_em: string
  lida_em: string | null
}

let sequencia = 0

/** Uma notificação da caixa; o ID é um UUID estável pela ordem de criação. */
export function notificacao(mudancas: Partial<ItemDaCaixa> = {}): ItemDaCaixa {
  sequencia += 1
  const numero = String(sequencia).padStart(12, '0')
  return {
    id: `0190a0b0-0000-7000-8000-${numero}`,
    tipo: 'acesso.papel_de_admin_alterado',
    pede_acao: false,
    titulo: `Título ${sequencia}`,
    texto: `Texto ${sequencia}`,
    item_tipo: 'acesso.usuario',
    item_id: '0190a0b0-0000-7000-8000-0000000000a1',
    caminho: '/acesso/usuarios',
    criada_em: '2026-11-20T15:30:00Z',
    lida_em: null,
    ...mudancas,
  }
}

const LIDA_EM = '2026-11-21T10:00:00Z'

export function caixaFalsa(inicial: ItemDaCaixa[]) {
  const itens = inicial.map((item) => ({ ...item }))
  const cursores: (string | null)[] = []
  const listar: Responder = (pedido) => {
    const busca = new URL(pedido.url).searchParams
    const antes = busca.get('antes')
    const limite = Number(busca.get('limite') ?? 20)
    cursores.push(antes)
    const inicio = antes ? itens.findIndex((item) => item.id === antes) + 1 : 0
    const pagina = itens.slice(inicio, inicio + limite)
    return json(200, { itens: pagina, tem_mais: inicio + limite < itens.length })
  }
  const ler: Responder = (pedido) => {
    const id = new URL(pedido.url).pathname.split('/').at(-3)
    const item = itens.find((candidato) => candidato.id === id)
    if (!item) return json(404, { error: { code: 'NOT_FOUND', message: 'Não encontrada.', details: null } })
    item.lida_em ??= LIDA_EM
    return json(200, item)
  }
  const rotas: Record<string, Responder> = {
    'GET /api/v1/notificacoes/resumo/': () =>
      json(200, {
        nao_lidas: itens.filter((item) => !item.lida_em).length,
        mais_recente_id: itens[0]?.id ?? null,
      }),
    'GET /api/v1/notificacoes/': listar,
    'POST /api/v1/notificacoes/ler-todas/': () => {
      const naoLidas = itens.filter((item) => !item.lida_em)
      for (const item of naoLidas) item.lida_em = LIDA_EM
      return json(200, { marcadas: naoLidas.length })
    },
  }
  for (const item of itens) rotas[`POST /api/v1/notificacoes/${item.id}/ler/`] = ler
  return { rotas, itens, cursores }
}
