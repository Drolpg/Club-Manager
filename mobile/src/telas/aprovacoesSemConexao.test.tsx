import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'

import { json } from '@/test/apiFalsa'
import { abrirDetalhe, apiDoDetalhe, MOTIVOS } from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const FAIXA = /^Sem conexão\./

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

describe('aprovações sem rede', () => {
  it('mantém o detalhe, bloqueia os comandos e guarda o que foi digitado até a rede voltar', async () => {
    const falsa = apiDoDetalhe(
      { acoes: ['aprovar', 'cancelar'] },
      { [MOTIVOS]: () => json(200, [{ id: '0190a0b0-0000-7000-8000-0000000000e1', texto: 'Ok' }]) },
    )
    await abrirDetalhe(falsa)
    await fireEvent.press(await screen.findByRole('button', { name: 'Cancelar' }))
    const formulario = within(screen.getByTestId('formulario-da-acao'))
    await fireEvent.changeText(formulario.getByLabelText('Motivo do cancelamento'), 'Sem verba')
    await act(async () => {
      definirRede(false)
      falsa.desligarRede()
    })
    expect(await screen.findByText(FAIXA)).toBeOnTheScreen()
    expect(screen.getByTestId('versao-1')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Aprovar' })).toBeDisabled()
    expect(formulario.getByRole('button', { name: 'Confirmar' })).toBeDisabled()
    expect(formulario.getByLabelText('Motivo do cancelamento').props.value).toBe('Sem verba')
    await act(async () => {
      falsa.ligarRede()
      definirRede(true)
    })
    await waitFor(() => expect(screen.queryByText(FAIXA)).toBeNull())
    expect(screen.getByRole('button', { name: 'Aprovar' })).toBeEnabled()
    expect(formulario.getByRole('button', { name: 'Confirmar' })).toBeEnabled()
  })
})
