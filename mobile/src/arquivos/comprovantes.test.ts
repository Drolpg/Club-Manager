import {
  imagePickerEstado,
  limparComprovantesFalsos,
} from '@/test/comprovantesFalsos'

import { recuperarFotoPendente, tirarFoto } from './comprovantes'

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
jest.mock('expo-crypto', () => ({ randomUUID: () => '0190a0b0-0000-4000-8000-000000001111' }))

beforeEach(limparComprovantesFalsos)

describe('nomes das fotos capturadas pela câmera (RF-170)', () => {
  it('troca nome UUID gerado na câmera por foto.jpg em tirarFoto', async () => {
    imagePickerEstado.resultadoCamera = {
      canceled: false,
      assets: [
        {
          uri: 'file:///tmp/cam.jpg',
          width: 1200,
          height: 900,
          fileName: 'eeaf278b-4c2a-4d1b-8a09-1234567890ab.jpg',
        },
      ],
    }

    const resultado = await tirarFoto()
    expect(resultado.tipo).toBe('ok')
    if (resultado.tipo === 'ok') expect(resultado.comprovante.nome).toBe('foto.jpg')
  })

  it('troca hash hexadecimal longo gerado na câmera por foto.jpg em recuperarFotoPendente', async () => {
    imagePickerEstado.resultadoPendente = {
      canceled: false,
      assets: [
        {
          uri: 'file:///tmp/pend.png',
          width: 1200,
          height: 900,
          fileName: 'a1b2c3d4e5f60718293a4b5c6d7e8f90.png',
        },
      ],
    }

    const resultado = await recuperarFotoPendente()
    expect(resultado.tipo).toBe('ok')
    if (resultado.tipo === 'ok') expect(resultado.comprovante.nome).toBe('foto.jpg')
  })

  it('mantém comprovante.jpg quando a câmera não envia fileName', async () => {
    imagePickerEstado.resultadoCamera = {
      canceled: false,
      assets: [{ uri: 'file:///tmp/sem-nome.jpg', width: 800, height: 600, fileName: null }],
    }

    const resultado = await tirarFoto()
    expect(resultado.tipo).toBe('ok')
    if (resultado.tipo === 'ok') expect(resultado.comprovante.nome).toBe('comprovante.jpg')
  })

  it('preserva nome legível em tirarFoto e recuperarFotoPendente', async () => {
    imagePickerEstado.resultadoCamera = {
      canceled: false,
      assets: [{ uri: 'file:///tmp/real.png', width: 800, height: 600, fileName: 'recibo.png' }],
    }
    const foto = await tirarFoto()
    expect(foto.tipo).toBe('ok')
    if (foto.tipo === 'ok') expect(foto.comprovante.nome).toBe('recibo.jpg')

    imagePickerEstado.resultadoPendente = {
      canceled: false,
      assets: [{ uri: 'file:///tmp/a.jpg', width: 800, height: 600, fileName: 'a.jpg' }],
    }
    const pendente = await recuperarFotoPendente()
    expect(pendente.tipo).toBe('ok')
    if (pendente.tipo === 'ok') expect(pendente.comprovante.nome).toBe('a.jpg')
  })
})
