// A conexão cai no envio e a nova tentativa é recusada antes de a API olhar a chave. Com o formulário ainda
// na tela, o envio seguinte repete a chave; no 401 a sessão acaba, e a chave se perde com o formulário.
import { act, fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi, json } from '@/test/apiFalsa'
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

const BOTAO = { name: 'Criar cobrança' }

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

async function enviar() {
  await fireEvent.press(screen.getByRole('button', BOTAO))
  await act(async () => void (await jest.advanceTimersByTimeAsync(50)))
}

/** O primeiro envio cai, o segundo leva a recusa e os outros são aceitos; devolve as chaves de cada um. */
async function cairESerRecusado(status: number, codigo: string): Promise<(string | null)[]> {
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
        if (chaves.length === 2) return erroDaApi(status, codigo)()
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
  await enviar()
  await screen.findByText(/ele não se repete/)
  await enviar()
  return chaves
}

it.each([
  [403, 'PERMISSION_DENIED'],
  [429, 'MUITAS_TENTATIVAS'],
])('com %i %s o formulário fica, e o envio seguinte repete a chave', async (status, codigo) => {
  const chaves = await cairESerRecusado(status, codigo)

  await enviar()

  expect(chaves).toHaveLength(3)
  expect(chaves[0]).toBeTruthy()
  expect(new Set(chaves).size).toBe(1)
})

it('com 401 a sessão acaba e o formulário sai da tela', async () => {
  const chaves = await cairESerRecusado(401, 'NOT_AUTHENTICATED')

  expect(await screen.findByLabelText('Nome de usuário ou e-mail')).toBeTruthy()
  expect(screen.queryByRole('button', BOTAO)).toBeNull()
  expect(chaves).toHaveLength(2)
  expect(chaves[1]).toBe(chaves[0])
})
