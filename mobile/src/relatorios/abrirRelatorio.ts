// O arquivo do pedido é baixado com o token, gravado no cache privado com nome opaco e entregue ao
// visualizador do sistema (ADR-025). O nome sugerido pela API é ignorado.
import { resultado } from '@/api/cliente'
import type { useApi } from '@/api/ProvedorDaApi'
import { abrirAnexo, vezDosAnexos } from '@/arquivos/anexos'

export async function abrirRelatorio(api: ReturnType<typeof useApi>, pedidoId: string): Promise<void> {
  // Guardada antes do pedido: se a sessão acabar no meio, o arquivo não é aberto.
  const vez = vezDosAnexos()
  let tipo = ''
  const guardarTipo = <T extends { response: Response }>(resposta: T): T => {
    tipo = resposta.response.headers.get('Content-Type') ?? ''
    return resposta
  }
  const pedido = api.logada.GET('/api/v1/relatorios/pedidos/{pedido_id}/arquivo/', {
    params: { path: { pedido_id: pedidoId } },
    parseAs: 'arrayBuffer',
  })
  const bytes = await resultado(pedido.then(guardarTipo))
  await abrirAnexo(bytes as ArrayBuffer, tipo, vez)
}
