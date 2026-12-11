import { act, screen, within } from '@testing-library/react-native'
import { router } from 'expo-router'

import { type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  detalheDaSaidaFalso,
  rotasDoDetalheDaSaida,
  SAIDA_ID,
  type DetalheDaSaidaFalso,
} from '@/test/saidasELancamentosFalso'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock(
  'expo-file-system',
  () => jest.requireActual('@/test/comprovantesFalsos').sistemaDeArquivosComEnviosFalso,
)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrirDetalhe(saida: DetalheDaSaidaFalso, extras: Record<string, Responder> = {}) {
  const falsa = apiFinanceiroFalsa(rotasBaseFinanceiro({ ...rotasDoDetalheDaSaida(saida), ...extras }))
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(`/saida/${SAIDA_ID}`))
  return falsa
}

function rotulosDosBotoes(): string[] {
  return within(screen.getByTestId('acoes-da-saida'))
    .getAllByRole('button')
    .map((botao) => String(botao.props.accessibilityLabel))
}

describe('ações da saída (RNF-16, ADR-026)', () => {
  it('mostra exatamente os botões de acoes, na ordem da API', async () => {
    await abrirDetalhe(
      detalheDaSaidaFalso({
        acoes: [
          'estornar',
          'liquidar',
          'devolver_sobra',
          'devolver_prestacao',
          'prestar_contas',
          'enviar_recurso',
        ],
      }),
    )

    await screen.findByTestId('acoes-da-saida')
    expect(rotulosDosBotoes()).toEqual([
      'Estornar',
      'Liquidar',
      'Devolver sobra',
      'Devolver prestação',
      'Prestar contas',
      'Enviar recurso',
    ])
  })

  it('pedir complemento não ganha botão: o texto leva ao site', async () => {
    await abrirDetalhe(detalheDaSaidaFalso({ acoes: ['pedir_complemento'] }))

    expect(await screen.findByText('Para pedir o complemento, use o site.')).toBeOnTheScreen()
    expect(within(screen.getByTestId('acoes-da-saida')).queryAllByRole('button')).toHaveLength(0)
  })

  it('código desconhecido não ganha botão e, sozinho, não abre a seção', async () => {
    await abrirDetalhe(detalheDaSaidaFalso({ acoes: ['cancelar', 'acao_futura'] }))

    await screen.findByTestId('detalhe-da-saida')
    expect(screen.queryByTestId('acoes-da-saida')).toBeNull()
  })
})
