// Anexos baixados para abrir no visualizador do sistema (ADR-025): só no cache privado do app, com nome
// opaco, numa pasta que é apagada inteira ao sair, em qualquer 401, no fim da sessão e na abertura seguinte
// do app (RNF-17). Nada vai para a galeria nem para os downloads, e nada vai para log.
import * as Crypto from 'expo-crypto'
import { Directory, File, Paths } from 'expo-file-system'

// Os tipos que a API serve nos anexos.
const EXTENSAO: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
}

export class SemVisualizador extends Error {}
export class AnexoNaoAbriu extends Error {}

const pasta = () => new Directory(Paths.cache, 'anexos')
const pastaDeEnvios = () => new Directory(Paths.cache, 'envios')

/** Grava os bytes no cache privado e entrega o arquivo ao visualizador do sistema. */
export async function abrirAnexo(bytes: ArrayBuffer, tipo: string): Promise<void> {
  const mimeType = (tipo.split(';')[0] ?? '').trim().toLowerCase()
  const extensao = EXTENSAO[mimeType]
  if (!extensao) throw new AnexoNaoAbriu()
  let arquivo: File
  try {
    const destino = pasta()
    if (!destino.exists) destino.create()
    arquivo = new File(destino, `${Crypto.randomUUID()}.${extensao}`)
    arquivo.write(new Uint8Array(bytes))
  } catch {
    throw new AnexoNaoAbriu()
  }
  // O tipo vai explícito: no Android, sem ele o módulo não acha o visualizador do arquivo.
  if (!(await File.canPreview(arquivo, { mimeType }))) throw new SemVisualizador()
  try {
    await arquivo.preview({ mimeType })
  } catch {
    throw new AnexoNaoAbriu()
  }
}

/** Apaga todos os anexos baixados. Sem pasta, não há o que apagar; uma falha não impede a saída. */
export function apagarAnexos(): void {
  try {
    const destino = pasta()
    if (destino.exists) destino.delete()
  } catch {
    // Nada a fazer: o sistema também limpa o cache quando precisa de espaço.
  }
}

/** Apaga a pasta privada de comprovantes preparados para envio (RF-170, RNF-17, ADR-025). */
export function apagarEnvios(): void {
  try {
    const destino = pastaDeEnvios()
    if (destino.exists) destino.delete()
  } catch {
    // Nada a fazer: o sistema também limpa o cache quando precisa de espaço.
  }
}
