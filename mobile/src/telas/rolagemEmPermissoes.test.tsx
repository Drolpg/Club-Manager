import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import { ScrollView } from 'react-native'

import { json } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  abrirPermissoes,
  apiDasConcessoes,
  idDoItem,
  REFERENCIAS,
  referencias,
} from '@/test/permissoesFalsas'
import { definirRede } from '@/test/redeFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@/test/redeFalsa').netInfoFalso)

const USUARIOS = [
  { id: idDoItem(7), nome: 'Diego Lima' },
  { id: idDoItem(8), nome: 'João Silva' },
  { id: idDoItem(9), nome: 'Mônica Souza' },
]

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirRede(true)
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

function criarApi() {
  return apiDasConcessoes({
    [REFERENCIAS]: () =>
      json(
        200,
        referencias({
          cargos: [{ id: idDoItem(1), nome: 'Tesoureiro' }],
          setores: [{ id: idDoItem(3), nome: 'Base' }],
          usuarios: USUARIOS,
        }),
      ),
  })
}

async function abrir() {
  const api = criarApi()
  await abrirPermissoes(api)
  await screen.findByText('Muda cores e escudo.')
  return api
}

describe('rolagem e busca de usuário na tela Permissões (RF-169, RNF-21)', () => {
  it('ao escolher uma pessoa, fecha a lista e reposiciona a rolagem na seção de concessão', async () => {
    const rolar = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => undefined)
    await abrir()

    const secao = screen.getByTestId('permissoes-secao-conceder')
    await fireEvent(secao, 'layout', {
      nativeEvent: { layout: { x: 0, y: 420, width: 360, height: 300 } },
    })

    await fireEvent.press(screen.getByRole('button', { name: 'Conceder a, Um cargo' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Uma pessoa' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Usuário, Escolha…' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Mônica Souza' }))

    expect(screen.getByRole('button', { name: 'Usuário, Mônica Souza' })).toBeCollapsed()
    expect(screen.getByRole('button', { name: 'Conceder' })).toBeOnTheScreen()
    await waitFor(() => expect(rolar).toHaveBeenCalledWith({ y: 420, animated: true }))
  })

  it('oferece busca local no seletor de usuário sem novos pedidos e não exibe busca em cargo', async () => {
    const api = await abrir()

    await fireEvent.press(screen.getByRole('button', { name: 'Cargo, Escolha…' }))
    expect(screen.queryByLabelText('Buscar pessoa')).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Cargo, Escolha…' }))

    await fireEvent.press(screen.getByRole('button', { name: 'Conceder a, Um cargo' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Uma pessoa' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Usuário, Escolha…' }))

    // Com o teclado da busca aberto, o primeiro toque numa pessoa já a escolhe.
    expect(screen.getByTestId('permissoes-rolagem').props.keyboardShouldPersistTaps).toBe('handled')

    const antes = api.pedidos.length
    const busca = screen.getByTestId('permissoes-alvo-busca')
    expect(busca.props.accessibilityLabel).toBe('Buscar pessoa')

    await fireEvent.changeText(busca, 'joao')
    expect(screen.getByRole('radio', { name: 'João Silva' })).toBeOnTheScreen()
    expect(screen.queryByRole('radio', { name: 'Mônica Souza' })).toBeNull()
    expect(screen.queryByRole('radio', { name: 'Diego Lima' })).toBeNull()

    await fireEvent.changeText(busca, 'zzzz')
    expect(screen.getByText('Nenhuma pessoa encontrada.')).toBeOnTheScreen()
    expect(api.pedidos).toHaveLength(antes)

    await fireEvent.changeText(busca, 'monica')
    await fireEvent.press(screen.getByRole('radio', { name: 'Mônica Souza' }))
    expect(screen.getByRole('button', { name: 'Usuário, Mônica Souza' })).toBeCollapsed()

    // Reabrir mostra a lista inteira, com a busca limpa.
    await fireEvent.press(screen.getByRole('button', { name: 'Usuário, Mônica Souza' }))
    expect(screen.getByRole('radio', { name: 'Diego Lima' })).toBeOnTheScreen()
    expect(screen.getByRole('radio', { name: 'João Silva' })).toBeOnTheScreen()
    expect(screen.getByRole('radio', { name: 'Mônica Souza' })).toBeOnTheScreen()
  })
})
