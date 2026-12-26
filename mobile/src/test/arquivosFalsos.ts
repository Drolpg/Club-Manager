// Fronteira falsa dos arquivos do aparelho (expo-file-system): guarda em memória o que foi gravado e apagado
// no cache, e simula o visualizador do sistema.
type Caminho = string

const gravados = new Map<Caminho, Uint8Array>()
const pastas = new Set<Caminho>()

export const arquivosFalsos = {
  gravados,
  pastas,
  podeVisualizar: true,
  falharAoVisualizar: false,
  visualizados: [] as Caminho[],
  tiposPedidos: [] as (string | undefined)[],
  apagadas: [] as Caminho[],
}

export function limparArquivos() {
  gravados.clear()
  pastas.clear()
  arquivosFalsos.podeVisualizar = true
  arquivosFalsos.falharAoVisualizar = false
  arquivosFalsos.visualizados.length = 0
  arquivosFalsos.tiposPedidos.length = 0
  arquivosFalsos.apagadas.length = 0
}

function juntar(partes: unknown[]): Caminho {
  return partes.map((parte) => (typeof parte === 'string' ? parte : (parte as { uri: string }).uri)).join('/')
}

class Directory {
  uri: string
  constructor(...partes: unknown[]) {
    this.uri = juntar(partes)
  }
  get exists() {
    return pastas.has(this.uri)
  }
  create() {
    pastas.add(this.uri)
  }
  delete() {
    pastas.delete(this.uri)
    for (const caminho of gravados.keys()) if (caminho.startsWith(`${this.uri}/`)) gravados.delete(caminho)
    arquivosFalsos.apagadas.push(this.uri)
  }
}

class File {
  uri: string
  constructor(...partes: unknown[]) {
    this.uri = juntar(partes)
  }
  write(bytes: Uint8Array) {
    gravados.set(this.uri, bytes)
  }
  static async canPreview(_arquivo: unknown, opcoes?: { mimeType?: string }) {
    arquivosFalsos.tiposPedidos.push(opcoes?.mimeType)
    return arquivosFalsos.podeVisualizar
  }
  async preview(opcoes?: { mimeType?: string }) {
    arquivosFalsos.tiposPedidos.push(opcoes?.mimeType)
    if (arquivosFalsos.falharAoVisualizar) throw new Error('falhou')
    arquivosFalsos.visualizados.push(this.uri)
  }
}

export const sistemaDeArquivosFalso = {
  __esModule: true,
  Paths: { cache: { uri: 'file:///cache' } },
  Directory,
  File,
}
