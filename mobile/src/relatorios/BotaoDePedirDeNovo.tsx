import { useConectado } from '@/rede/conexao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Texto } from '@/ui'

import { useRepetir, type PedidoDeRelatorio } from './consultas'
import { qualPedido } from './rotulos'

// Os parâmetros repetidos não têm campo na tela: o motivo que a API deu vai no próprio item.
function motivos(erro: unknown): string {
  const dosCampos = Object.values(errosPorCampo(erro)).flat()
  return dosCampos.length > 0 ? dosCampos.join(' ') : mensagemDoErro(erro)
}

export function BotaoDePedirDeNovo({ pedido }: { pedido: PedidoDeRelatorio }) {
  const conectado = useConectado()
  const repetir = useRepetir(pedido.id)
  return (
    <>
      {pedido.acoes.includes('pedir_de_novo') && (
        <Botao
          rotulo={TEXTOS.relatorios.pedirDeNovo}
          doItem={qualPedido(pedido)}
          variante="secundario"
          aoTocar={() => repetir.mutate()}
          desabilitado={!conectado || repetir.isPending}
          testID={`pedir-de-novo-${pedido.id}`}
        />
      )}
      {repetir.isSuccess && <Texto accessibilityRole="alert">{TEXTOS.relatorios.pedidoNaFila}</Texto>}
      {repetir.isError && <Texto variante="erro">{motivos(repetir.error)}</Texto>}
    </>
  )
}
