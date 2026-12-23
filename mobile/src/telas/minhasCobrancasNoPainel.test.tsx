import { fireEvent, screen } from '@testing-library/react-native'

import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  apiDoPainel,
  minhasCobrancas,
  painelBasico,
  painelCompleto,
  ID_DA_PROXIMA_COBRANCA,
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

const RESUMO = '2 em aberto (R$ 130,00), 1 atrasada (R$ 45,00) e 3 em validação.'
const PROXIMA = 'Próxima: Mensalidade de dezembro, R$ 30,00, vence em 31/12/2026.'

describe('"Minhas cobranças" no painel (RF-168, RF-103)', () => {
  it('aparece no painel básico: a próxima no destaque e o resumo na linha', async () => {
    await abrirApp(apiDoPainel(painelBasico()))

    expect(await screen.findByText(RESUMO)).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Abrir cobrança' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: `Minhas cobranças, ${RESUMO}` })).toBeOnTheScreen()
  })

  it('aparece no painel completo', async () => {
    await abrirApp(apiDoPainel(painelCompleto()))

    expect(await screen.findByText(RESUMO)).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: PROXIMA })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Ver minhas cobranças' })).toBeOnTheScreen()
  })

  it('o toque na próxima abre a cobrança', async () => {
    await abrirApp(apiDoPainel())

    await fireEvent.press(await screen.findByRole('button', { name: PROXIMA }))

    expect(screen).toHavePathname(`/cobranca/${ID_DA_PROXIMA_COBRANCA}`)
  })

  it('"Ver minhas cobranças" abre a aba "Financeiro" em "Minhas cobranças"', async () => {
    await abrirApp(apiDoPainel())

    await fireEvent.press(await screen.findByRole('button', { name: 'Ver minhas cobranças' }))

    expect(await screen.findByRole('tab', { name: 'Minhas cobranças' })).toBeSelected()
  })

  it('sem próxima, só o resumo', async () => {
    const semProxima = minhasCobrancas({ proxima: null })
    await abrirApp(apiDoPainel(painelCompleto({ minhas_cobrancas: semProxima })))

    expect(await screen.findByText(RESUMO)).toBeOnTheScreen()
    expect(screen.queryByText(/^Próxima:/)).toBeNull()
  })
})
