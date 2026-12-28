// Dois avisos tocados enquanto o app abre: vale o segundo, mesmo que a leitura do primeiro termine depois
// (RF-160, D-70). A parte nativa está em plugins/ultimoAvisoTocado.test.ts.
import { act, screen, waitFor } from '@testing-library/react-native'

import { json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { caixaFalsa, notificacao } from '@/test/caixaFalsa'
import { apiFinanceiroFalsa, detalheDaCobranca, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes, sistemaFalso, tocarNoAviso } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const PRIMEIRA = '0190e000-0000-7000-8000-0000000000a1'
const SEGUNDA = '0190e000-0000-7000-8000-0000000000a2'
const aviso = (id: string) => notificacao({ titulo: 'Nova cobrança', item_tipo: 'cobranca', item_id: id })

afterEach(() => {
  jest.restoreAllMocks()
})

it('o segundo aviso tocado durante a abertura abre o item dele, e não o do primeiro', async () => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
  const [primeiro, segundo] = [aviso(PRIMEIRA), aviso(SEGUNDA)]
  const rotas: Record<string, Responder> = {}
  for (const id of [PRIMEIRA, SEGUNDA]) {
    rotas[`GET /api/v1/financeiro/cobrancas/${id}/`] = () => json(200, detalheDaCobranca({ id }))
    rotas[`GET /api/v1/financeiro/cobrancas/${id}/historico/`] = () => json(200, [])
  }
  const falsa = apiFinanceiroFalsa(
    rotasBaseFinanceiro({ ...caixaFalsa([primeiro, segundo]).rotas, ...rotas }),
  )
  let terminarLeitura = () => undefined as void
  sistemaFalso.ultimoToque.mockReturnValueOnce(
    new Promise((resolver) => {
      terminarLeitura = () => resolver(primeiro.id)
    }),
  )

  await abrirApp(falsa)
  await act(async () => tocarNoAviso(segundo.id))
  await waitFor(() => expect(screen).toHavePathname(`/cobranca/${SEGUNDA}`))
  await act(async () => terminarLeitura())

  await act(async () => {
    await jest.advanceTimersByTimeAsync(500)
  })
  expect(screen).toHavePathname(`/cobranca/${SEGUNDA}`)
  const lidos = falsa.pedidos.filter((pedido) => pedido.rota.endsWith('/ler/')).map(({ rota }) => rota)
  expect(lidos).toEqual([`POST /api/v1/notificacoes/${segundo.id}/ler/`])
})
