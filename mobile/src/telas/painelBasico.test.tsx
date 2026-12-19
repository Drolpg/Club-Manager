import { fireEvent, screen } from '@testing-library/react-native'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { apiDoPainel, painelBasico } from '@/test/painelFalso'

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

const AVISO = 'Seu cadastro está concluído e aguarda a classificação pelo administrador do clube.'

describe('painel básico no "Início" (RF-103)', () => {
  it('mostra o aviso, as cobranças e as não lidas, sem número do clube nem rota de gestão', async () => {
    const api = apiDoPainel(painelBasico())
    await abrirApp(api)

    expect(await screen.findByText(AVISO)).toBeOnTheScreen()
    expect(screen.getByText('Você tem 5 notificações não lidas.')).toBeOnTheScreen()
    for (const texto of ['Entradas', 'Saldo livre', 'Próximos eventos', 'Últimos comunicados']) {
      expect(screen.queryByText(texto)).toBeNull()
    }
    const rotas = api.pedidos.map((pedido) => pedido.rota)
    const deGestao = /lancamentos|financeiro\/cobrancas|caixa|entradas|saidas|calendario|comunicados/
    expect(rotas.filter((rota) => deGestao.test(rota))).toEqual([])
  })

  it('sem classificação pendente, sem o aviso', async () => {
    const painel = painelBasico({ classificacao_pendente: false, notificacoes_nao_lidas: 0 })
    await abrirApp(apiDoPainel(painel))

    expect(await screen.findByText('Você não tem notificações não lidas.')).toBeOnTheScreen()
    expect(screen.queryByText(AVISO)).toBeNull()
  })

  it('"Abrir notificações" leva à aba', async () => {
    const api = apiDoPainel(painelBasico({ notificacoes_nao_lidas: 1 }), {
      'GET /api/v1/notificacoes/': () => json(200, { itens: [], tem_mais: false }),
    })
    await abrirApp(api)

    expect(await screen.findByText('Você tem 1 notificação não lida.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Abrir notificações' }))

    expect(screen).toHavePathname('/notificacoes')
  })
})
