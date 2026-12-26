import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Alert } from 'react-native'

import { ErroDaApi } from '@/api/erros'
import { useApi } from '@/api/ProvedorDaApi'
import { textoDaFalhaAoAbrir } from '@/documentos/abrirArquivo'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { Botao, Texto } from '@/ui'

import { abrirRelatorio } from './abrirRelatorio'
import { CHAVE_DOS_PEDIDOS, CHAVE_DOS_TIPOS, type PedidoDeRelatorio } from './consultas'
import { qualPedido } from './rotulos'

// Fica montado mesmo sem o botão: quando a API recusa o arquivo, o pedido perde a ação na reconsulta e a
// mensagem continua no item.
export function BotaoDeAbrir({ pedido }: { pedido: PedidoDeRelatorio }) {
  const api = useApi()
  const cliente = useQueryClient()
  const conectado = useConectado()
  const abrir = useMutation({
    mutationFn: () => abrirRelatorio(api, pedido.id),
    // Sem rede falha na hora: nada fica em fila para depois.
    networkMode: 'always',
    onError: (erro) => {
      if (!(erro instanceof ErroDaApi) || (erro.status !== 403 && erro.status !== 409)) return
      void cliente.invalidateQueries({ queryKey: CHAVE_DOS_PEDIDOS })
      // Sem a permissão, os tipos que a pessoa pode pedir também mudaram (ADR-026).
      if (erro.status === 403) void cliente.invalidateQueries({ queryKey: CHAVE_DOS_TIPOS })
    },
  })
  // "Meus dados" junta contato e cobranças da própria pessoa, e a cópia que o outro aplicativo fizer foge do
  // app: a pergunta vem antes de baixar.
  function tocar() {
    if (pedido.tipo !== 'MEUS_DADOS') {
      abrir.mutate()
      return
    }
    Alert.alert(TEXTOS.relatorios.abrirMeusDadosTitulo, TEXTOS.relatorios.abrirMeusDadosTexto, [
      { text: TEXTOS.cancelar, style: 'cancel' },
      { text: TEXTOS.relatorios.abrir, onPress: () => abrir.mutate() },
    ])
  }

  return (
    <>
      {pedido.acoes.includes('baixar') && (
        <Botao
          rotulo={TEXTOS.relatorios.abrir}
          doItem={qualPedido(pedido)}
          variante="secundario"
          aoTocar={tocar}
          desabilitado={!conectado || abrir.isPending}
          testID={`abrir-${pedido.id}`}
        />
      )}
      {abrir.isError && <Texto variante="erro">{textoDaFalhaAoAbrir(abrir.error)}</Texto>}
    </>
  )
}
