import { act, fireEvent, screen } from '@testing-library/react-native'

import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { abrirMarca, apiDaMarca, marcaVigente, urlDoAtivo } from '@/test/marcaGestaoFalsa'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@/test/redeFalsa').netInfoFalso)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirRede(true)
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  definirRede(true)
})

describe('marca sem conexão (RF-171)', () => {
  it('o carregado continua e nenhuma escrita nem consulta nova sai', async () => {
    const api = apiDaMarca({}, marcaVigente({ escudo_url: urlDoAtivo(1) }))
    await abrirMarca(api)
    await screen.findByDisplayValue('#0A7D32')
    const antes = api.pedidos.length

    await act(async () => definirRede(false))

    expect(screen.getAllByTestId('faixa-sem-conexao').length).toBeGreaterThan(0)
    expect(screen.getByDisplayValue('#0A7D32')).toBeOnTheScreen()
    const bloqueados = [
      'Salvar identidade',
      'Enviar Escudo',
      'Enviar Ícone Relatórios',
      'Remover Escudo',
      'Restaurar padrão',
      'Ver histórico',
    ]
    for (const nome of bloqueados) {
      const botao = screen.getByRole('button', { name: nome })
      expect(botao).toBeDisabled()
      await fireEvent.press(botao)
    }
    expect(api.pedidos).toHaveLength(antes)
  })
})
