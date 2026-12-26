// Decidir uma solicitação muda o que as outras áreas mostram: o gasto aprovado abre uma saída, o evento
// muda de situação e o painel muda de números. As listas em memória não podem continuar as antigas.
import { act, renderHook, waitFor } from '@testing-library/react-native'

import { apiFalsa, json } from '@/test/apiFalsa'
import { criarProvedores } from '@/test/provedores'

import { useComando } from './comandos'

jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)

const ID = '0190d000-0000-7000-8000-0000000000a1'
const APROVAR = `POST /api/v1/aprovacoes/solicitacoes/${ID}/aprovar/`

const AFETADAS = [
  ['financeiro', 'saidas'],
  ['eventos', 'lista'],
  ['relatorios', 'painel', 'corrente'],
  ['aprovacoes', 'lista'],
]
const ALHEIA = ['relatorios', 'pedidos']

it('aprovar deixa velhas as listas do financeiro, dos eventos e do painel', async () => {
  const api = apiFalsa({ [APROVAR]: () => json(200, {}) })
  const { Provedores, cliente } = criarProvedores(api)
  for (const chave of [...AFETADAS, ALHEIA]) cliente.setQueryData(chave, [])
  const { result } = await renderHook(() => useComando(ID), { wrapper: Provedores })

  const corpo = { versao: 1, motivo_id: ID, texto: '' }
  await act(() => result.current.mutateAsync({ acao: 'aprovar', corpo }))

  await waitFor(() => {
    for (const chave of AFETADAS) expect(cliente.getQueryState(chave)?.isInvalidated).toBe(true)
  })
  expect(cliente.getQueryState(ALHEIA)?.isInvalidated).toBe(false)
})
