// O ponto único de destino por tipo de item (RF-160). Os marcos que entregam telas de item acrescentam aqui o
// seu tipo; nada navega pelo caminho do site. Sem destino, a notificação aberta é a tela.
import type { Href } from 'expo-router'

export const DESTINOS: Partial<Record<string, (itemId: string) => Href>> = {
  solicitacao: (id) => ({ pathname: '/solicitacao/[id]', params: { id } }),
  cobranca: (id) => ({ pathname: '/cobranca/[id]', params: { id } }),
  entrada: (id) => ({ pathname: '/entrada/[id]', params: { id } }),
  saida: (id) => ({ pathname: '/saida/[id]', params: { id } }),
  evento: (id) => ({ pathname: '/evento/[id]', params: { id } }),
  comunicado: (id) => ({ pathname: '/comunicado/[id]', params: { id } }),
  pedido_de_relatorio: (id) => ({ pathname: '/relatorios', params: { pedido: id } }),
  cadastro_de_usuario: (id) => ({ pathname: '/usuario/[id]', params: { id } }),
}

// O item destes avisos é a pessoa, e não uma tela: o que se abre é a lista em que há o que fazer.
const LISTAS: Partial<Record<string, Href>> = {
  'financeiro.diretor_desativado_com_saidas': { pathname: '/financeiro', params: { opcao: 'saidas' } },
}

/** A lista, na aba dela, a que um aviso leva. */
export const listaDoAviso = (tipo: string): Href | null => LISTAS[tipo] ?? null

export function destinoDoItem(itemTipo: string, itemId: string): Href | null {
  const destino = DESTINOS[itemTipo]
  return destino ? destino(itemId) : null
}
