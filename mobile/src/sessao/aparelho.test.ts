import { limparArmazenamento } from '@/test/armazenamentoFalso'

import { dadosDoAparelho, modeloLimpo, plataforma } from './aparelho'

jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('expo-device', () => ({ modelName: 'Pixel 8' }))
jest.mock('expo-crypto', () => ({ randomUUID: jest.fn(() => '0190a0b0-0000-4000-8000-000000000002') }))

beforeEach(limparArmazenamento)

describe('dados do aparelho', () => {
  it('limpa o modelo: sem caracteres de controle, espaços aparados, até 80 caracteres', () => {
    expect(modeloLimpo('Pixel 8')).toBe('Pixel 8')
    expect(modeloLimpo('  Pixel\u00008\n ')).toBe('Pixel8')
    expect(modeloLimpo('Galaxy S24')).toBe('Galaxy S24')
    expect(modeloLimpo('x'.repeat(81))).toBe('x'.repeat(80))
  })

  it('usa "Android" quando o sistema não informa o modelo', () => {
    expect(modeloLimpo(null)).toBe('Android')
    expect(modeloLimpo(undefined)).toBe('Android')
    expect(modeloLimpo('  \u0007 ')).toBe('Android')
  })

  it('traduz a plataforma para o código da API', () => {
    expect(plataforma('android')).toBe('ANDROID')
    expect(plataforma('ios')).toBe('IOS')
  })

  it('monta o aparelho do login com o ID de instalação guardado, a plataforma e o modelo', async () => {
    expect(await dadosDoAparelho()).toEqual({
      instalacao_id: '0190a0b0-0000-4000-8000-000000000002',
      plataforma: 'ANDROID',
      modelo: 'Pixel 8',
    })
  })
})
