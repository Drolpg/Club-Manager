// A rota da reação alterna: o mesmo toque reage ou retira. Se a reação foi gravada e a resposta se perdeu, o
// toque para retirá-la, já com a tela atualizada, é outra intenção, e não a repetição do primeiro (ADR-030).
import { act, fireEvent, render, screen } from '@testing-library/react-native'

import { apiFalsa, json } from '@/test/apiFalsa'
import { CONTAGEM_VAZIA, detalheDoComunicado, REACAO } from '@/test/comunicadosFalsos'
import { criarProvedores } from '@/test/provedores'

import type { Comunicado } from './consultas'
import { ReacoesDoComunicado } from './ReacoesDoComunicado'

jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('node:crypto').randomUUID() }))

const comReacao = (minha: string | null) =>
  detalheDoComunicado({
    acoes: ['reagir'],
    reacoes: { contagem: { ...CONTAGEM_VAZIA, CIENTE: minha ? 1 : 0 }, minha },
  } as Partial<Comunicado>)

/** O primeiro toque reage e fica sem resposta; o segundo vem com a tela mostrando `depois`. */
async function chavesDosDoisToques(depois: string | null): Promise<(string | null)[]> {
  const chaves: (string | null)[] = []
  const api = apiFalsa({
    [REACAO]: (pedido) => {
      chaves.push(pedido.headers.get('Idempotency-Key'))
      if (chaves.length === 1) throw new TypeError('Network request failed')
      return json(200, { contagem: CONTAGEM_VAZIA, minha: null })
    },
  })
  const { Provedores } = criarProvedores(api)
  const tela = await render(<ReacoesDoComunicado comunicado={comReacao(null)} />, { wrapper: Provedores })
  const tocar = async () => {
    await fireEvent.press(await screen.findByTestId('comunicado-reacao-CIENTE'))
    await act(async () => {})
  }

  await tocar()
  await screen.findByRole('alert')
  await tela.rerender(<ReacoesDoComunicado comunicado={comReacao(depois)} />)
  await tocar()
  expect(chaves).toHaveLength(2)
  return chaves
}

it('com a reação já na tela, o toque para retirar leva outra chave', async () => {
  const [primeira, segunda] = await chavesDosDoisToques('CIENTE')

  expect(primeira).toBeTruthy()
  expect(segunda).toBeTruthy()
  expect(segunda).not.toBe(primeira)
})

it('sem a tela ter atualizado, o novo toque repete a chave', async () => {
  const [primeira, segunda] = await chavesDosDoisToques(null)

  expect(primeira).toBeTruthy()
  expect(segunda).toBe(primeira)
})
