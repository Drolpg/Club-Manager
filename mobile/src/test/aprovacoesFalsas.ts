// Apoio dos testes de tela das aprovações: a API falsa com o usuário dentro e as respostas das listas.
import { fireEvent, screen } from '@testing-library/react-native'

import { apiFalsa, json, semConteudo, sessaoAtual, USUARIO_A, type Responder } from './apiFalsa'
import { abrirApp } from './app'
import { marcaDoClube } from './marcaFalsa'

export const ACOES = 'GET /api/v1/aprovacoes/acoes/'
export const FILA = 'GET /api/v1/aprovacoes/fila/'
export const LISTA = 'GET /api/v1/aprovacoes/solicitacoes/'
export const TIPOS = 'GET /api/v1/aprovacoes/tipos/'

let sequencia = 0

export function itemDaLista(dados: Record<string, unknown> = {}) {
  sequencia += 1
  const id = `0190a0b0-0000-7000-8000-${String(sequencia).padStart(12, '0')}`
  return {
    id,
    tipo: 'teste.pedido',
    tipo_nome: 'Pedido de teste',
    situacao: 'EM_ANALISE',
    solicitante: { id: '0190a0b0-0000-7000-8000-0000000000b2', nome: 'Bruno Solicitante' },
    resumo: `Pedido ${sequencia}`,
    valor: '150.00',
    numero_da_versao_atual: 1,
    aguardando_desde: '2026-12-01T13:00:00Z',
    criada_em: '2026-12-01T13:00:00Z',
    atualizada_em: '2026-12-02T13:00:00Z',
    ...dados,
  }
}

// O usuário dos testes não tem cargo nem papel de admin: a aba depende só das ações gerais da API.
export function apiDasAprovacoes(extras: Record<string, Responder> = {}) {
  return apiFalsa({
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
    'GET /api/v1/acesso/app/sessao/': sessaoAtual({ ...USUARIO_A, admin: false, tem_cargo: false }),
    'DELETE /api/v1/acesso/app/sessao/': semConteudo,
    'GET /api/v1/notificacoes/resumo/': () => json(200, { nao_lidas: 0, mais_recente_id: null }),
    [ACOES]: () => json(200, { acoes: ['ver_solicitacoes'] }),
    [FILA]: () => json(200, []),
    [LISTA]: () => json(200, { itens: [], tem_mais: false }),
    [TIPOS]: () => json(200, [{ codigo: 'teste.pedido', nome: 'Pedido de teste', tem_valor: true }]),
    ...extras,
  })
}

export async function abrirAprovacoes(api: ReturnType<typeof apiFalsa>) {
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  await fireEvent.press(await screen.findByRole('tab', { name: 'Aprovações' }))
}

export function pedidosDe(api: ReturnType<typeof apiFalsa>, rota: string) {
  return api.pedidos.filter((pedido) => pedido.rota === rota)
}

/** Os parâmetros de consulta de cada pedido a um caminho, na ordem em que foram feitos. */
export function consultasDe(api: ReturnType<typeof apiFalsa>, caminho: string): URLSearchParams[] {
  return api.fetch.mock.calls
    .map(([pedido]) => new URL(pedido.url))
    .filter((url) => url.pathname === caminho)
    .map((url) => url.searchParams)
}
