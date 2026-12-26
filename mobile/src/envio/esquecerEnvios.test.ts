// Uma mudança aceita faz o formulário esquecer os envios sem resposta, menos o que ainda está em curso: se ele
// cair, a nova tentativa tem de repetir a chave dele (ADR-030).
import { renderHook } from '@testing-library/react-native'

import { erroDeRede } from '@/api/erros'

import { useChaveDeEnvio } from './useChaveDeEnvio'

let mockGeradas = 0
jest.mock('expo-crypto', () => ({ randomUUID: () => `chave-${++mockGeradas}` }))

const A = ['chave-pix', 'a@example.org']

beforeEach(() => {
  mockGeradas = 0
})

async function comGuardador() {
  const { result } = await renderHook(() => useChaveDeEnvio({ soOUltimo: true }))
  const comChave = result.current
  /** Começa um envio de A que só cai quando `derrubar` é chamado. */
  const comecar = () => {
    let chave = ''
    let cair = () => {}
    const envio = comChave(A, (cabecalho) => {
      chave = cabecalho['Idempotency-Key']
      return new Promise<never>((_resolver, recusar) => (cair = () => recusar(erroDeRede())))
    })
    const derrubar = async () => {
      cair()
      await expect(envio).rejects.toMatchObject({ codigo: 'ENVIO_SEM_RESPOSTA' })
    }
    return { chave, derrubar }
  }
  return { comChave, comecar }
}

it('esquece o envio que ficou sem resposta', async () => {
  const { comChave, comecar } = await comGuardador()
  const primeiro = comecar()
  await primeiro.derrubar()

  comChave.esquecer()

  expect(comecar().chave).not.toBe(primeiro.chave)
})

it('não esquece o envio em curso: se ele cair, a chave se repete', async () => {
  const { comChave, comecar } = await comGuardador()
  const primeiro = comecar()

  comChave.esquecer()
  const igualAoMesmoTempo = comecar()
  await primeiro.derrubar()
  await igualAoMesmoTempo.derrubar()

  expect(igualAoMesmoTempo.chave).toBe(primeiro.chave)
  expect(comecar().chave).toBe(primeiro.chave)
})

it('com um dos dois envios iguais ainda em curso, não esquece', async () => {
  const { comChave, comecar } = await comGuardador()
  const primeiro = comecar()
  const segundo = comecar()
  await primeiro.derrubar()

  comChave.esquecer()
  await segundo.derrubar()

  expect(comecar().chave).toBe(primeiro.chave)
})
