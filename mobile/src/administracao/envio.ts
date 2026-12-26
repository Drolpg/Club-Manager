// Os comandos destas telas: um pedido por vez, com o erro na tela e as listas recarregadas depois. O que foi
// confirmado num diálogo sensível só é enviado depois da confirmação do aparelho (ADR-027).
import { useQueryClient, type QueryKey } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { Alert } from 'react-native'

import { ErroDaApi } from '@/api/erros'
import { useConectado } from '@/rede/conexao'
import {
  ErroDeConfirmacaoForte,
  exigirConfirmacaoForte,
  sessaoDaConfirmacao,
} from '@/seguranca/confirmacaoForte'
import { TEXTOS } from '@/textos'

import { useAoRecusar } from './acoesGerais'

// Ligada só enquanto roda o que um diálogo sensível confirmou: o envio a lê antes de qualquer espera.
let proximoESensivel = false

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
    const sensivel = proximoESensivel
    if (enviando.current) return
    enviando.current = true
    definirOcupado(true)
    definirErro(null)
    let recusado = false
    // Sem a confirmação do aparelho nada saiu: não há o que recarregar.
    let naoEnviado = false
    try {
      if (sensivel) await exigirConfirmacaoForte()
      await comando()
    } catch (falha) {
      definirErro(falha)
      recusar(falha)
      recusado = falha instanceof ErroDaApi && falha.status === 403
      naoEnviado = falha instanceof ErroDeConfirmacaoForte
    }
    // Depois de uma recusa de acesso, recarregar as listas só repetiria a recusa.
    if (!recusado && !naoEnviado) {
      for (const queryKey of recarregar) void cliente.invalidateQueries({ queryKey })
    }
    enviando.current = false
    definirOcupado(false)
  }

  return { enviar, erro, ocupado, bloqueado: !conectado || ocupado }
}

/** A confirmação de um comando, com o efeito escrito, sem pedir a do aparelho. */
// O diálogo fica aberto mesmo que a sessão acabe: o toque que vem depois não faz nada (RNF-17, ADR-027).
export function confirmarSimples(titulo: string, texto: string, aoConfirmar: () => void) {
  const daSessao = sessaoDaConfirmacao()
  Alert.alert(titulo, texto, [
    { text: TEXTOS.cancelar, style: 'cancel' },
    {
      text: titulo,
      style: 'destructive',
      onPress: () => {
        if (daSessao === sessaoDaConfirmacao()) aoConfirmar()
      },
    },
  ])
}

/** A confirmação de uma ação sensível: depois do diálogo, o envio ainda pede a do aparelho. */
export function confirmar(titulo: string, texto: string, aoConfirmar: () => void) {
  confirmarSimples(titulo, texto, () => {
    proximoESensivel = true
    try {
      aoConfirmar()
    } finally {
      proximoESensivel = false
    }
  })
}
