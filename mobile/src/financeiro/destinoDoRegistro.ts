// A tela de cada registro de um lançamento ou de um estorno, pelo ponto único de destino (RF-160). O tipo
// que a API devolve ("SAIDA") em minúsculas é a chave do destino ("saida"): só troca de texto, sem regra.
import type { Href } from 'expo-router'

import { destinoDoItem } from '@/notificacoes/destino'

interface Referencia {
  tipo: string
  id: string
}

/** O original, quando a API o informa (a saída da devolução, o alvo do estorno); senão, o próprio item. */
export function destinoDoLancamento(item: Referencia & { original: Referencia | null }): Href | null {
  const alvo = item.original ?? item
  return destinoDoItem(alvo.tipo.toLowerCase(), alvo.id)
}

export function destinoDoEstorno(item: { alvo_tipo: string; alvo_id: string }): Href | null {
  return destinoDoItem(item.alvo_tipo.toLowerCase(), item.alvo_id)
}
