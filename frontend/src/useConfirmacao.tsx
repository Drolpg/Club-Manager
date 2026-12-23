import { useState } from 'react'
import { Botao, Modal } from './ui'
import { useTravaDeEnvio } from './useTravaDeEnvio'

export interface PedidoDeConfirmacao {
  /** O nome da ação: vai no título e no botão que confirma. */
  rotulo: string
  /** O efeito da ação, para a pessoa conferir antes. */
  texto: string
  perigo?: boolean
  acao: () => Promise<unknown>
}

/**
 * O diálogo de confirmação das ações sensíveis. Só o botão da ação envia, e uma vez só; "Cancelar", o X, o
 * fundo e o Esc fecham sem mexer no que foi digitado. Durante o envio, o diálogo fica aberto e travado.
 */
export function useConfirmacao() {
  const [pedido, definirPedido] = useState<PedidoDeConfirmacao | null>(null)
  const { enviando, travar } = useTravaDeEnvio()

  function fechar() {
    if (!enviando) definirPedido(null)
  }

  function confirmar() {
    void travar(async () => {
      try {
        await pedido?.acao()
      } finally {
        definirPedido(null)
      }
    })
  }

  const dialogo = (
    <Modal aberto={pedido !== null} titulo={pedido?.rotulo ?? ''} aoFechar={fechar}>
      <p>{pedido?.texto}</p>
      <div className="grupo-botoes">
        <Botao variante={pedido?.perigo ? 'perigo' : 'primario'} disabled={enviando} onClick={confirmar}>
          {pedido?.rotulo}
        </Botao>
        <Botao disabled={enviando} onClick={fechar}>
          Cancelar
        </Botao>
      </div>
    </Modal>
  )

  return { pedirConfirmacao: definirPedido, dialogo }
}
