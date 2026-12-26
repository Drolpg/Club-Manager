// A conexão cai no envio e a pessoa tenta de novo: a tela diz que pode tentar, e o pedido repete a chave, para
// a API devolver o registro que talvez já exista em vez de criar outro.
import { act, fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  apiFinanceiroFalsa,
  CATEGORIA_UNIFORME,
  CHAVE_PIX_PADRAO,
  detalheDaCobranca,
  PESSOA_BRUNO,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('node:crypto').randomUUID() }))
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const SEM_RESPOSTA =
  'O servidor não respondeu. Pode tentar de novo: se o envio já tiver sido gravado, ele não se repete.'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

it('a tela anuncia que pode tentar de novo, e a nova tentativa repete a chave', async () => {
  const chaves: (string | null)[] = []
  const falsa = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: ['ver_cobrancas', 'criar_cobranca'] }),
      'GET /api/v1/financeiro/categorias/': () => json(200, [CATEGORIA_UNIFORME]),
      'GET /api/v1/financeiro/chaves-pix/': () => json(200, [CHAVE_PIX_PADRAO]),
      'GET /api/v1/financeiro/pessoas/': () => json(200, [PESSOA_BRUNO]),
      'POST /api/v1/financeiro/cobrancas/': (pedido) => {
        chaves.push(pedido.headers.get('Idempotency-Key'))
        if (chaves.length === 1) throw new TypeError('Network request failed')
        return json(201, detalheDaCobranca())
      },
    }),
  )
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push('/cobranca/nova'))
  await fireEvent.press(await screen.findByText('Bruno Tesoureiro'))
  await fireEvent.press(await screen.findByText('Uniforme'))
  await fireEvent.changeText(screen.getByLabelText('Descrição'), 'Camisa de jogo')
  await fireEvent.changeText(screen.getByLabelText('Valor (R$)'), '189,90')
  await fireEvent.changeText(screen.getByLabelText('Vencimento'), '25/01/2027')

  await fireEvent.press(screen.getByRole('button', { name: 'Criar cobrança' }))
  // Como alerta, o leitor de tela o anuncia sem a pessoa procurar.
  expect(await screen.findByRole('alert')).toHaveTextContent(SEM_RESPOSTA)

  await fireEvent.press(screen.getByRole('button', { name: 'Criar cobrança' }))
  await act(async () => void (await jest.advanceTimersByTimeAsync(50)))

  expect(screen.queryByText(SEM_RESPOSTA)).toBeNull()
  expect(chaves).toHaveLength(2)
  expect(chaves[0]).toBeTruthy()
  expect(chaves[1]).toBe(chaves[0])
})
