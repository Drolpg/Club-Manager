import { useState } from 'react'
import { criarGuardador, type GuardadorDeChave } from './api/chaveDeEnvio'

/**
 * A chave dos envios de um formulário, criada com ele. Fica no componente da página, e não no diálogo de
 * confirmação: fechar o diálogo depois de uma falha não pode perdê-la.
 */
export function useChaveDeEnvio(): GuardadorDeChave {
  const [guardador] = useState(criarGuardador)
  return guardador
}
