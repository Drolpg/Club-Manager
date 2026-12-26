// O arquivo de uma versão do documento, em bytes, pela rota autenticada; o tipo vem da resposta (RNF-07).
import { resultado } from '@/api/cliente'
import { ErroDaApi } from '@/api/erros'
import type { useApi } from '@/api/ProvedorDaApi'
import { SemVisualizador } from '@/arquivos/anexos'
import { mensagemDoErro, TEXTOS } from '@/textos'

type Api = ReturnType<typeof useApi>

/** A versão vigente, sem número, ou a versão com o número dado. */
export async function baixarDocumento(
  api: Api,
  documentoId: string,
  numero: number | null,
): Promise<{ bytes: ArrayBuffer; tipo: string }> {
  let tipo = ''
  const guardarTipo = <T extends { response: Response }>(resposta: T): T => {
    tipo = resposta.response.headers.get('Content-Type') ?? ''
    return resposta
  }
  const pedido =
    numero === null
      ? api.logada.GET('/api/v1/comunicacao/documentos/{documento_id}/arquivo/', {
          params: { path: { documento_id: documentoId } },
          parseAs: 'arrayBuffer',
        })
      : api.logada.GET('/api/v1/comunicacao/documentos/{documento_id}/versoes/{numero}/arquivo/', {
          params: { path: { documento_id: documentoId, numero } },
          parseAs: 'arrayBuffer',
        })
  const bytes = await resultado(pedido.then(guardarTipo))
  return { bytes, tipo }
}

/** O texto de uma falha ao abrir o arquivo: sem visualizador, erro da API ou falha local. */
export function textoDaFalhaAoAbrir(erro: unknown): string {
  if (erro instanceof SemVisualizador) return TEXTOS.semVisualizador
  if (erro instanceof ErroDaApi) return mensagemDoErro(erro)
  return TEXTOS.naoAbriuArquivo
}
