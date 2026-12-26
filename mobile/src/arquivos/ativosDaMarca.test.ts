import {
  arquivosEnvioEstado,
  documentPickerEstado,
  documentPickerFalso,
  imageManipulatorFalso,
  limparComprovantesFalsos,
} from '@/test/comprovantesFalsos'

import { escolherImagemDaMarca } from './ativosDaMarca'

jest.mock('expo-crypto', () => ({ randomUUID: () => '0190a0b0-0000-7000-8000-00000000f001' }))
jest.mock('expo-document-picker', () => jest.requireActual('@/test/comprovantesFalsos').documentPickerFalso)
jest.mock('expo-image-picker', () => jest.requireActual('@/test/comprovantesFalsos').imagePickerFalso)
jest.mock(
  'expo-image-manipulator',
  () => jest.requireActual('@/test/comprovantesFalsos').imageManipulatorFalso,
)
jest.mock(
  'expo-file-system',
  () => jest.requireActual('@/test/comprovantesFalsos').sistemaDeArquivosComEnviosFalso,
)

const DO_SELETOR = 'file:///cache/DocumentPicker/escudo.png'
const COPIA = 'file:///cache/envios/0190a0b0-0000-7000-8000-00000000f001'
const BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 7])

function escolher(name: string, mimeType?: string) {
  arquivosEnvioEstado.gravados.set(DO_SELETOR, BYTES)
  documentPickerEstado.resultado = { canceled: false, assets: [{ uri: DO_SELETOR, name, mimeType }] }
}

beforeEach(limparComprovantesFalsos)

describe('escolha de imagem da marca (RF-170, ADR-021)', () => {
  it('abre o seletor de arquivos só para PNG e WebP', async () => {
    await escolherImagemDaMarca()
    expect(documentPickerFalso.getDocumentAsync).toHaveBeenCalledWith({
      type: ['image/png', 'image/webp'],
      copyToCacheDirectory: true,
      multiple: false,
    })
  })

  it('cancelar não copia nada', async () => {
    expect(await escolherImagemDaMarca()).toEqual({ tipo: 'cancelado' })
    expect(arquivosEnvioEstado.gravados.size).toBe(0)
  })

  it.each([
    ['escudo.png', 'image/png', 'png', 'image/png'],
    ['Escudo.WEBP', 'image/webp', 'webp', 'image/webp'],
    ['escudo.png', undefined, 'png', 'image/png'],
  ])('copia os bytes originais de %s para a pasta de envios', async (nome, mime, extensao, esperado) => {
    escolher(nome, mime)
    const resultado = await escolherImagemDaMarca()
    expect(resultado).toEqual({
      tipo: 'ok',
      arquivo: { uri: `${COPIA}.${extensao}`, nome, mime: esperado },
    })
    expect(arquivosEnvioEstado.gravados.get(`${COPIA}.${extensao}`)).toEqual(BYTES)
    // A cópia feita pelo seletor sai do aparelho, e a imagem não é recomprimida.
    expect(arquivosEnvioEstado.gravados.has(DO_SELETOR)).toBe(false)
    expect(imageManipulatorFalso.ImageManipulator.manipulate).not.toHaveBeenCalled()
  })

  it('sem conseguir preparar o arquivo, avisa e apaga a cópia do seletor', async () => {
    escolher('escudo.png', 'image/png')
    jest
      .spyOn(
        jest.requireActual('@/test/comprovantesFalsos').sistemaDeArquivosComEnviosFalso.File.prototype,
        'copy',
      )
      .mockRejectedValueOnce(new Error('sem espaço'))
    expect(await escolherImagemDaMarca()).toEqual({ tipo: 'erro' })
    expect(arquivosEnvioEstado.gravados.has(DO_SELETOR)).toBe(false)
  })
})
