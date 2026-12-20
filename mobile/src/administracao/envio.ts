// Os comandos destas telas: um pedido por vez, com o erro na tela e as listas recarregadas depois.
import { useQueryClient, type QueryKey } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { Alert } from 'react-native'

import { ErroDaApi } from '@/api/erros'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'

import { useAoRecusar } from './acoesGerais'

/** `aoRecusar` troca o que é perguntado de novo num 403; sem ele, são as ações do acesso. */
export function useEnvio(aoRecusar?: (erro: unknown) => void) {
  const cliente = useQueryClient()
  const aoRecusarDoAcesso = useAoRecusar()
  const recusar = aoRecusar ?? aoRecusarDoAcesso
  const conectado = useConectado()
  const [erro, definirErro] = useState<unknown>(null)
  const [ocupado, definirOcupado] = useState(false)
  // O estado só vale no próximo desenho: a referência impede dois pedidos do mesmo toque repetido.
  const enviando = useRef(false)

  async function enviar(comando: () => Promise<void>, recarregar: readonly QueryKey[]) {
    if (enviando.current) return
    enviando.current = true
    definirOcupado(true)
    definirErro(null)
    let recusado = false
    try {
      await comando()
    } catch (falha) {
      definirErro(falha)
      recusar(falha)
      recusado = falha instanceof ErroDaApi && falha.status === 403
    }
    // Depois de uma recusa de acesso, recarregar as listas só repetiria a recusa.
    if (!recusado) {
      for (const queryKey of recarregar) void cliente.invalidateQueries({ queryKey })
    }
    enviando.current = false
    definirOcupado(false)
  }

  return { enviar, erro, bloqueado: !conectado || ocupado }
}

/** A confirmação de um comando, com o efeito escrito. */
export function confirmar(titulo: string, texto: string, aoConfirmar: () => void) {
  Alert.alert(titulo, texto, [
    { text: TEXTOS.cancelar, style: 'cancel' },
    { text: titulo, style: 'destructive', onPress: aoConfirmar },
  ])
}
