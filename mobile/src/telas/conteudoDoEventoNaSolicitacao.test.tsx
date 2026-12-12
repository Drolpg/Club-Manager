import { fireEvent, screen, within } from '@testing-library/react-native'

import { json } from '@/test/apiFalsa'
import { abrirDetalhe, apiDoDetalhe } from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  DETALHE_DO_EVENTO,
  detalheDoEvento,
  HISTORICO_DO_EVENTO,
  historicoDoEvento,
  solicitacaoDoEvento,
} from '@/test/eventosFalsos'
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

const { versoes } = solicitacaoDoEvento()

describe('conteúdo do evento na solicitação (RF-163, RF-166)', () => {
  it('mostra o conteúdo do evento legível e "Abrir o evento" leva ao evento', async () => {
    const falsa = apiDoDetalhe(
      { tipo: 'evento', tipo_nome: 'Evento', tem_valor: false, versoes },
      {
        [DETALHE_DO_EVENTO]: () => json(200, detalheDoEvento()),
        [HISTORICO_DO_EVENTO]: () => json(200, historicoDoEvento()),
      },
    )
    await abrirDetalhe(falsa)

    const conteudo = await screen.findByTestId('versao-1-evento')
    expect(within(conteudo).getByText('Conteúdo do evento')).toBeOnTheScreen()
    expect(within(conteudo).getByText('20/12/2026 às 19:30')).toBeOnTheScreen()
    expect(within(conteudo).getByText('Campo do bairro')).toBeOnTheScreen()
    expect(within(conteudo).getByText('Sem custo')).toBeOnTheScreen()

    await fireEvent.press(within(conteudo).getByRole('button', { name: 'Abrir o evento' }))

    expect(await screen.findByRole('header', { name: 'Amistoso contra o Vila' })).toBeOnTheScreen()
  })

  it('um conteúdo de outra forma continua genérico', async () => {
    await abrirDetalhe(apiDoDetalhe())

    expect(await screen.findByTestId('versao-1')).toBeOnTheScreen()
    expect(screen.getByText('descricao')).toBeOnTheScreen()
    expect(screen.queryByText('Conteúdo do evento')).toBeNull()
  })
})
