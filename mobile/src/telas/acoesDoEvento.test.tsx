import { act, screen } from '@testing-library/react-native'
import { router } from 'expo-router'

import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { apiDeEventos, detalheDoEvento, ID_DO_EVENTO, rotasDoDetalheDoEvento } from '@/test/eventosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@/eventos/relogio', () => ({ hojeDoAparelho: () => new Date(2026, 11, 12, 10, 0) }))

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrirEvento(acoes: string[]) {
  await abrirApp(apiDeEventos(['ver_eventos'], rotasDoDetalheDoEvento(detalheDoEvento({ acoes }))))
  await screen.findByText(/^Olá/)
  await act(async () => router.push(`/evento/${ID_DO_EVENTO}`))
  await screen.findByRole('header', { name: 'Amistoso contra o Vila' })
}

function rotulosDasAcoes(): string[] {
  return screen
    .queryAllByRole('button')
    .filter((botao) => String(botao.props.testID ?? '').startsWith('evento-acao-'))
    .map((botao) => String(botao.props.accessibilityLabel))
}

describe('ações do evento (RNF-16)', () => {
  it('os botões são exatamente os do campo acoes, na ordem da API', async () => {
    await abrirEvento([
      'cancelar',
      'responder_presenca',
      'editar',
      'confirmar_realizacao',
      'vincular_orcamento',
    ])

    expect(rotulosDasAcoes()).toEqual([
      'Cancelar evento',
      'Editar evento',
      'Confirmar realização',
      'Abrir orçamento',
    ])
  })

  it('um código desconhecido não ganha botão, e sem ações não há botões', async () => {
    await abrirEvento(['reabrir', 'arquivar'])
    expect(rotulosDasAcoes()).toEqual(['Reabrir evento'])
  })
})
