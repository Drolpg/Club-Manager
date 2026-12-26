// Anexos baixados para abrir no visualizador do sistema (ADR-025): só no cache privado do app, com nome
// opaco, numa pasta que é apagada inteira ao sair, em qualquer 401, no fim da sessão e na abertura seguinte
// do app (RNF-17). Nada vai para a galeria nem para os downloads, e nada vai para log.
import * as Crypto from 'expo-crypto'
import { Directory, File, Paths } from 'expo-file-system'

// Os tipos que a API serve nos anexos e nos relatórios.
const EXTENSAO: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'text/csv': 'csv',
  'application/zip': 'zip',
}

export class SemVisualizador extends Error {}
export class AnexoNaoAbriu extends Error {}

const pasta = () => new Directory(Paths.cache, 'anexos')
const pastaDeEnvios = () => new Directory(Paths.cache, 'envios')

// Quantas vezes os anexos foram apagados: quem começou a abrir um arquivo antes de uma limpeza desiste dele.
let limpezas = 0

/** A vez atual dos anexos, a guardar antes de pedir o arquivo à API. */
export function vezDosAnexos(): number {
  return limpezas
}

// O que foi gravado depois de a sessão acabar não fica no cache.
function descartar(arquivo: File): void {
  try {
    if (arquivo.exists) arquivo.delete()
  } catch {
    // Nada a fazer: a próxima limpeza apaga a pasta.
  }
}

/**
 * Grava os bytes no cache privado e entrega o arquivo ao visualizador do sistema. Com `vez`, se os anexos
 * foram apagados desde então (fim da sessão), volta sem abrir, sem mensagem e sem deixar arquivo.
 */
export async function abrirAnexo(bytes: ArrayBuffer, tipo: string, vez?: number): Promise<void> {
  const mimeType = (tipo.split(';')[0] ?? '').trim().toLowerCase()
  const extensao = EXTENSAO[mimeType]
  if (!extensao) throw new AnexoNaoAbriu()
  const acabou = () => vez !== undefined && vez !== limpezas
  if (acabou()) return
  let arquivo: File
  try {
    const destino = pasta()
    if (!destino.exists) destino.create()
    arquivo = new File(destino, `${Crypto.randomUUID()}.${extensao}`)
    // A gravação é assíncrona: sem esperar, o visualizador poderia ser consultado antes de o arquivo existir.
    await arquivo.write(new Uint8Array(bytes))
  } catch {
    if (acabou()) return
    throw new AnexoNaoAbriu()
  }
  if (acabou()) return descartar(arquivo)
  // O tipo vai explícito: no Android, sem ele o módulo não acha o visualizador do arquivo.
  const podeVer = await File.canPreview(arquivo, { mimeType })
  if (acabou()) return descartar(arquivo)
  if (!podeVer) throw new SemVisualizador()
  try {
    await arquivo.preview({ mimeType })
  } catch {
    throw new AnexoNaoAbriu()
  }
}

/** Apaga todos os anexos baixados. Sem pasta, não há o que apagar; uma falha não impede a saída. */
export function apagarAnexos(): void {
  limpezas += 1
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
