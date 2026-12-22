// Fronteira nativa das imagens da marca (RF-170, ADR-021, ADR-025): seletor de arquivos do sistema, sem
// câmera e sem recompressão, com os bytes originais copiados para Paths.cache/envios/ sob nome opaco, sem
// log de nome nem de caminho. Formato, dimensões e tamanho são conferidos só pela API.
import * as Crypto from 'expo-crypto'
import * as DocumentPicker from 'expo-document-picker'
import { Directory, File, Paths } from 'expo-file-system'

import { vezDosAnexos } from './anexos'
import { apagarArquivo, type ComprovanteEscolhido } from './comprovantes'

export type EscolhaDeImagem =
  | { tipo: 'ok'; arquivo: ComprovanteEscolhido }
  | { tipo: 'cancelado' }
  | { tipo: 'erro' }

// Se a sessão acabar durante a escolha, a cópia é apagada e nada é entregue (RNF-17, ADR-025).
export async function escolherImagemDaMarca(): Promise<EscolhaDeImagem> {
  const vez = vezDosAnexos()
  const escolha = await doSeletor()
  if (vez === vezDosAnexos()) return escolha
  if (escolha.tipo === 'ok') apagarArquivo(escolha.arquivo.uri)
  return { tipo: 'cancelado' }
}

async function doSeletor(): Promise<EscolhaDeImagem> {
  let escolhido: string | null = null
  try {
    const resultado = await DocumentPicker.getDocumentAsync({
      type: ['image/png', 'image/webp'],
      copyToCacheDirectory: true,
      multiple: false,
    })
    const asset = !resultado.canceled ? resultado.assets?.[0] : undefined
    if (!asset) return { tipo: 'cancelado' }
    escolhido = asset.uri
    const extensao = /\.([a-z0-9]{1,8})$/i.exec(asset.name)?.[1]?.toLowerCase()
    const mime = asset.mimeType?.trim().toLowerCase() || (extensao ? `image/${extensao}` : '')
    const pasta = new Directory(Paths.cache, 'envios')
    if (!pasta.exists) pasta.create()
    const copia = new File(pasta, `${Crypto.randomUUID()}.${extensao ?? 'bin'}`)
    await new File(asset.uri).copy(copia)
    return {
      tipo: 'ok',
      arquivo: { uri: copia.uri, nome: asset.name, mime: mime || 'application/octet-stream' },
    }
  } catch {
    return { tipo: 'erro' }
  } finally {
    apagarArquivo(escolhido)
  }
}
