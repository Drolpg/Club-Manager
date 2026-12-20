import { fireEvent, screen } from '@testing-library/react-native'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  apiDoPerfil,
  cobrancaDoPerfil,
  COBRANCAS_DO_PERFIL,
  eventoDoPerfil,
  EVENTOS_DO_PERFIL,
  paginaSeguinte,
  PERFIL,
  perfil,
} from '@/test/painelFalso'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const SENSIVEL = /987|Negrito|Tesouraria|Aprovar gastos/

describe('segurança do painel e do perfil (RF-100, RN-008)', () => {
  it('só o perfil próprio, com token e no-store, sem log nem valor guardado no aparelho', async () => {
    const saidas = (['log', 'info', 'warn', 'error', 'debug'] as const).map((nivel) =>
      jest.spyOn(console, nivel).mockImplementation(() => undefined),
    )
    const cobrancas = {
      itens: [cobrancaDoPerfil(1, { descricao: '<b>Negrito</b>', valor: '987.65' })],
      tem_mais: true,
    }
    const eventos = { itens: [eventoDoPerfil(1)], tem_mais: true }
    const semCache: (string | null)[] = []
    const api = apiDoPerfil({
      [PERFIL]: (pedido) => {
        semCache.push(pedido.headers.get('Cache-Control'))
        return json(200, perfil({ cobrancas, eventos }))
      },
      [COBRANCAS_DO_PERFIL]: paginaSeguinte([cobrancaDoPerfil(2)]).responder,
      [EVENTOS_DO_PERFIL]: paginaSeguinte([eventoDoPerfil(2)]).responder,
    })
    await abrirApp(api)
    await fireEvent.press(await screen.findByRole('tab', { name: 'Mais' }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Meu perfil' }))

    expect(await screen.findByText('<b>Negrito</b>')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Carregar mais cobranças' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Carregar mais eventos' }))
    await screen.findByText('Mensalidade 2')
    await screen.findByText('Evento 2')

    const doPerfil = api.pedidos.filter((pedido) => /perfil|permissoes/.test(pedido.rota))
    expect([...new Set(doPerfil.map((pedido) => pedido.rota))].sort()).toEqual([
      'GET /api/v1/permissoes/acoes/',
      'GET /api/v1/permissoes/minhas/',
      'GET /api/v1/relatorios/perfil/',
      'GET /api/v1/relatorios/perfil/cobrancas/',
      'GET /api/v1/relatorios/perfil/eventos/',
    ])
    expect(doPerfil.every((pedido) => pedido.autorizacao === 'Bearer cma_guardado')).toBe(true)
    expect(semCache).toContain('no-store')
    expect([...guardado.values()].join(' ')).not.toMatch(SENSIVEL)
    const escrito = saidas.flatMap((saida) => saida.mock.calls.flat()).join(' ')
    expect(escrito).not.toMatch(SENSIVEL)
    expect(escrito).not.toContain('cma_guardado')
  })
})
