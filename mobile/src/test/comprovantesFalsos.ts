// Falsos das fronteiras nativas de área de transferência, câmera, galeria, seletor de arquivos,
// manipulador de imagem e sistema de arquivos com pasta de envios (sem alterar arquivosFalsos.ts).

export interface GravacaoClipboard {
  texto: string
  opcoes: unknown
}

export const clipboardFalso = {
  gravacoes: [] as GravacaoClipboard[],
  leituras: 0,
  setStringAsync: jest.fn(async (texto: string, opcoes?: unknown) => {
    clipboardFalso.gravacoes.push({ texto, opcoes })
    return true
  }),
  getStringAsync: jest.fn(async () => {
    clipboardFalso.leituras += 1
    throw new Error('O app nunca deve ler a área de transferência.')
  }),
}

export interface ResultadoPickerAsset {
  uri: string
  width: number
  height: number
  fileName?: string | null
  mimeType?: string | null
}

export const imagePickerEstado = {
  permissaoCamera: true,
  pediuPermissaoCamera: 0,
  resultadoCamera: { canceled: true, assets: null as ResultadoPickerAsset[] | null },
  resultadoGaleria: { canceled: true, assets: null as ResultadoPickerAsset[] | null },
  resultadoPendente: null as
    | null
    | { canceled: boolean; assets: ResultadoPickerAsset[] | null }
    | { code: string; message: string }
    | ({ canceled: boolean; assets: ResultadoPickerAsset[] | null } | { code: string; message: string })[],
}

export const imagePickerFalso = {
  requestCameraPermissionsAsync: jest.fn(async () => {
    imagePickerEstado.pediuPermissaoCamera += 1
    return {
      granted: imagePickerEstado.permissaoCamera,
      status: imagePickerEstado.permissaoCamera ? 'granted' : 'denied',
    }
  }),
  launchCameraAsync: jest.fn(async () => imagePickerEstado.resultadoCamera),
  launchImageLibraryAsync: jest.fn(async () => imagePickerEstado.resultadoGaleria),
  getPendingResultAsync: jest.fn(async () => imagePickerEstado.resultadoPendente),
}

export interface ResultadoDocumentoAsset {
  uri: string
  name: string
  mimeType?: string | null
  size?: number
}

export const documentPickerEstado = {
  resultado: { canceled: true, assets: null as ResultadoDocumentoAsset[] | null },
}

export const documentPickerFalso = {
  getDocumentAsync: jest.fn(async () => documentPickerEstado.resultado),
}

export interface OperacaoImagem {
  uriOrigem: string
  redimensionamento: { width?: number; height?: number } | null
  opcoesSalvar: { compress?: number; format?: string } | null
}

export const imageManipulatorEstado = {
  operacoes: [] as OperacaoImagem[],
  falhar: false,
  contador: 0,
}

interface ContextoManipulador {
  resize: jest.Mock<ContextoManipulador, [{ width?: number; height?: number }]>
  renderAsync: jest.Mock<
    Promise<{
      width: number
      height: number
      saveAsync: jest.Mock<
        Promise<{ uri: string; width: number; height: number }>,
        [{ compress?: number; format?: string }?]
      >
    }>,
    []
  >
}

export const imageManipulatorFalso = {
  SaveFormat: { JPEG: 'jpeg', PNG: 'png', WEBP: 'webp' },
  ImageManipulator: {
    manipulate: jest.fn((uriOrigem: string): ContextoManipulador => {
      const registro: OperacaoImagem = {
        uriOrigem,
        redimensionamento: null,
        opcoesSalvar: null,
      }
      const contexto: ContextoManipulador = {
        resize: jest.fn((tamanho: { width?: number; height?: number }): ContextoManipulador => {
          registro.redimensionamento = tamanho
          return contexto
        }),
        renderAsync: jest.fn(async () => {
          if (imageManipulatorEstado.falhar) throw new Error('falha_ao_renderizar')
          return {
            width: registro.redimensionamento?.width ?? 2400,
            height: registro.redimensionamento?.height ?? 1600,
            saveAsync: jest.fn(async (opcoes?: { compress?: number; format?: string }) => {
              if (imageManipulatorEstado.falhar) throw new Error('falha_ao_salvar')
              registro.opcoesSalvar = opcoes ?? null
              imageManipulatorEstado.operacoes.push(registro)
              imageManipulatorEstado.contador += 1
              const uri = `file:///cache/manipulado-${imageManipulatorEstado.contador}.jpg`
              arquivosEnvioEstado.gravados.set(uri, new Uint8Array([0xff, 0xd8, 0xff]))
              return { uri, width: registro.redimensionamento?.width ?? 1000, height: 800 }
            }),
          }
        }),
      }
      return contexto
    }),
  },
}

const gravados = new Map<string, Uint8Array>()
const pastas = new Set<string>()

export const arquivosEnvioEstado = {
  gravados,
  pastas,
  podeVisualizar: true,
  falharAoVisualizar: false,
  visualizados: [] as string[],
  tiposPedidos: [] as (string | undefined)[],
  apagadas: [] as string[],
  arquivosApagados: [] as string[],
}

function juntar(partes: unknown[]): string {
  return partes.map((parte) => (typeof parte === 'string' ? parte : (parte as { uri: string }).uri)).join('/')
}

class DirectoryFalso {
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
    arquivosEnvioEstado.apagadas.push(this.uri)
  }
}

class FileFalso {
  uri: string
  constructor(...partes: unknown[]) {
    this.uri = juntar(partes)
  }
  get exists() {
    return gravados.has(this.uri)
  }
  write(bytes: Uint8Array) {
    gravados.set(this.uri, bytes)
  }
  async bytes(): Promise<Uint8Array> {
    const dados = gravados.get(this.uri)
    if (!dados) throw new Error(`Arquivo ausente: ${this.uri}`)
    return dados
  }
  async copy(destino: FileFalso): Promise<void> {
    const bytes = gravados.get(this.uri) ?? new Uint8Array([1, 2, 3])
    gravados.set(destino.uri, bytes)
  }
  delete() {
    gravados.delete(this.uri)
    arquivosEnvioEstado.arquivosApagados.push(this.uri)
  }
  static async canPreview(_arquivo: unknown, opcoes?: { mimeType?: string }) {
    arquivosEnvioEstado.tiposPedidos.push(opcoes?.mimeType)
    return arquivosEnvioEstado.podeVisualizar
  }
  async preview(opcoes?: { mimeType?: string }) {
    arquivosEnvioEstado.tiposPedidos.push(opcoes?.mimeType)
    if (arquivosEnvioEstado.falharAoVisualizar) throw new Error('falhou')
    arquivosEnvioEstado.visualizados.push(this.uri)
  }
}

export const sistemaDeArquivosComEnviosFalso = {
  __esModule: true,
  Paths: { cache: { uri: 'file:///cache' } },
  Directory: DirectoryFalso,
  File: FileFalso,
}

export function limparComprovantesFalsos() {
  clipboardFalso.gravacoes.length = 0
  clipboardFalso.leituras = 0
  clipboardFalso.setStringAsync.mockClear()
  clipboardFalso.getStringAsync.mockClear()

  imagePickerEstado.permissaoCamera = true
  imagePickerEstado.pediuPermissaoCamera = 0
  imagePickerEstado.resultadoCamera = { canceled: true, assets: null }
  imagePickerEstado.resultadoGaleria = { canceled: true, assets: null }
  imagePickerEstado.resultadoPendente = null
  imagePickerFalso.requestCameraPermissionsAsync.mockClear()
  imagePickerFalso.launchCameraAsync.mockClear()
  imagePickerFalso.launchImageLibraryAsync.mockClear()
  imagePickerFalso.getPendingResultAsync.mockClear()

  documentPickerEstado.resultado = { canceled: true, assets: null }
  documentPickerFalso.getDocumentAsync.mockClear()

  imageManipulatorEstado.operacoes.length = 0
  imageManipulatorEstado.falhar = false
  imageManipulatorEstado.contador = 0
  imageManipulatorFalso.ImageManipulator.manipulate.mockClear()

  gravados.clear()
  pastas.clear()
  arquivosEnvioEstado.podeVisualizar = true
  arquivosEnvioEstado.falharAoVisualizar = false
  arquivosEnvioEstado.visualizados.length = 0
  arquivosEnvioEstado.tiposPedidos.length = 0
  arquivosEnvioEstado.apagadas.length = 0
  arquivosEnvioEstado.arquivosApagados.length = 0
}
