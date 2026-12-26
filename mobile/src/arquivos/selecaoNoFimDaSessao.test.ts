// Uma escolha de arquivo que termina de ser preparada depois do fim da sessão é descartada (RNF-17, ADR-025).
import {
  arquivosEnvioEstado,
  documentPickerEstado,
  imagePickerEstado,
  limparComprovantesFalsos,
  sistemaDeArquivosComEnviosFalso,
} from '@/test/comprovantesFalsos'

import { apagarAnexos, apagarEnvios } from './anexos'
import { escolherImagemDaMarca } from './ativosDaMarca'
import { escolherArquivo, escolherDaGaleria, recuperarFotoPendente, tirarFoto } from './comprovantes'

jest.mock('expo-image-picker', () => jest.requireActual('@/test/comprovantesFalsos').imagePickerFalso)
jest.mock('expo-document-picker', () => jest.requireActual('@/test/comprovantesFalsos').documentPickerFalso)
jest.mock(
  'expo-image-manipulator',
  () => jest.requireActual('@/test/comprovantesFalsos').imageManipulatorFalso,
)
jest.mock(
  'expo-file-system',
  () => jest.requireActual('@/test/comprovantesFalsos').sistemaDeArquivosComEnviosFalso,
)
jest.mock('expo-crypto', () => ({ randomUUID: () => '0190a0b0-0000-4000-8000-00000000ffff' }))

const FOTO = { uri: 'file:///cache/ImagePicker/foto.jpg', width: 800, height: 600, fileName: 'foto.jpg' }
const PDF = { uri: 'file:///cache/DocumentPicker/a.pdf', name: 'a.pdf', mimeType: 'application/pdf' }
const PNG = { uri: 'file:///cache/DocumentPicker/a.png', name: 'a.png', mimeType: 'image/png' }

beforeEach(() => {
  limparComprovantesFalsos()
  imagePickerEstado.resultadoCamera = { canceled: false, assets: [FOTO] }
  imagePickerEstado.resultadoGaleria = { canceled: false, assets: [FOTO] }
  imagePickerEstado.resultadoPendente = { canceled: false, assets: [FOTO] }
})

afterEach(() => {
  jest.restoreAllMocks()
})

type Arquivo = InstanceType<typeof sistemaDeArquivosComEnviosFalso.File>

/** Segura a cópia para o cache de envios, o último passo do preparo. */
function prenderCopia() {
  const original = sistemaDeArquivosComEnviosFalso.File.prototype.copy
  let soltar: () => void = () => undefined
  let chegou: () => void = () => undefined
  const emPreparo = new Promise<void>((ok) => (chegou = ok))
  jest
    .spyOn(sistemaDeArquivosComEnviosFalso.File.prototype, 'copy')
    .mockImplementation(async function (this: Arquivo, para) {
      await new Promise<void>((ok) => {
        soltar = ok
        chegou()
      })
      await original.call(this, para)
    })
  return { emPreparo, soltar: () => soltar() }
}

const copias = () =>
  [...arquivosEnvioEstado.gravados.keys()].filter((caminho) => caminho.startsWith('file:///cache/envios/'))

describe.each([
  ['câmera', tirarFoto, PDF, 'cancelado'],
  ['galeria', escolherDaGaleria, PDF, 'cancelado'],
  ['seletor de arquivo com PDF', escolherArquivo, PDF, 'cancelado'],
  ['seletor de arquivo com imagem', escolherArquivo, PNG, 'cancelado'],
  ['imagem da marca', escolherImagemDaMarca, PNG, 'cancelado'],
  ['foto recuperada', recuperarFotoPendente, PDF, 'nenhum'],
] as const)('%s', (_nome, escolher, documento, descartado) => {
  it('não deixa cópia nem entrega o arquivo quando a sessão acaba durante o preparo', async () => {
    documentPickerEstado.resultado = { canceled: false, assets: [documento] }
    const copia = prenderCopia()

    const escolha = escolher()
    await copia.emPreparo
    apagarAnexos()
    apagarEnvios()
    copia.soltar()

    await expect(escolha).resolves.toEqual({ tipo: descartado })
    expect(copias()).toEqual([])
  })

  it('entrega o arquivo quando a sessão segue', async () => {
    documentPickerEstado.resultado = { canceled: false, assets: [documento] }

    await expect(escolher()).resolves.toMatchObject({ tipo: 'ok' })
    expect(copias()).toHaveLength(1)
  })
})
