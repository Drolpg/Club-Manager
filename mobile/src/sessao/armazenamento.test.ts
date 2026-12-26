import {
  armazenamentoSeguroFalso,
  guardado,
  leiturasQueFalham,
  limparArmazenamento,
} from '@/test/armazenamentoFalso'

import {
  apagarToken,
  gravarTema,
  gravarToken,
  lerOuCriarInstalacao,
  lerTema,
  lerToken,
} from './armazenamento'

jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)

beforeEach(limparArmazenamento)

describe('armazenamento seguro', () => {
  it('guarda, lê e apaga o token só na chave dele', async () => {
    await gravarToken('cma_token')
    expect(guardado.get('cm.token')).toBe('cma_token')
    expect(await lerToken()).toBe('cma_token')
    await apagarToken()
    expect(await lerToken()).toBeNull()
  })

  it('leitura que falha vale como "sem valor" e apaga a chave', async () => {
    guardado.set('cm.token', 'cma_token')
    leiturasQueFalham.add('cm.token')
    expect(await lerToken()).toBeNull()
    expect(armazenamentoSeguroFalso.deleteItemAsync).toHaveBeenCalledWith('cm.token')
  })

  it('gera o ID de instalação na primeira vez e o reaproveita depois', async () => {
    const gerar = jest.fn(() => '0190a0b0-0000-4000-8000-000000000001')
    expect(await lerOuCriarInstalacao(gerar)).toBe('0190a0b0-0000-4000-8000-000000000001')
    expect(await lerOuCriarInstalacao(gerar)).toBe('0190a0b0-0000-4000-8000-000000000001')
    expect(gerar).toHaveBeenCalledTimes(1)
  })

  it('ID de instalação ilegível é trocado por outro', async () => {
    guardado.set('cm.instalacao', 'antigo')
    leiturasQueFalham.add('cm.instalacao')
    expect(await lerOuCriarInstalacao(() => 'novo')).toBe('novo')
  })

  it('guarda o tema escolhido e ignora valor fora dos três', async () => {
    expect(await lerTema()).toBeNull()
    await gravarTema('escuro')
    expect(await lerTema()).toBe('escuro')
    guardado.set('cm.tema', 'roxo')
    expect(await lerTema()).toBeNull()
  })
})
