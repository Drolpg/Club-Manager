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

// O aviso que fala de várias saídas, ou de várias cobranças, não tem um item para abrir: o destino é a lista. O
// tipo é o do aviso, e não uma permissão; quem vê a lista continua sendo o que a API informa.
const LISTAS: Partial<Record<string, Href>> = {
  'financeiro.diretor_desativado_com_saidas': { pathname: '/financeiro', params: { opcao: 'saidas' } },
  'financeiro.diretor_desativado_com_cobrancas': { pathname: '/financeiro', params: { opcao: 'gestao' } },
}

/** A lista que a notificação abre em outra aba, quando ela não fala de um item só. */
export function listaDaNotificacao(tipo: string): Href | null {
  return LISTAS[tipo] ?? null
}

/** O aviso sobre o papel, a classificação ou uma permissão de quem o recebeu. */
export function falaDoProprioAcesso(itemTipo: string): boolean {
  return itemTipo === 'conta_propria'
}

export function destinoDoItem(itemTipo: string, itemId: string): Href | null {
  const destino = DESTINOS[itemTipo]
  return destino ? destino(itemId) : null
}
