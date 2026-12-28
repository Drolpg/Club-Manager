import { fireEvent, screen, within } from '@testing-library/react-native'

import { json } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  abrirMais,
  abrirUsuario,
  apiDaAdministracao,
  idDoUsuario,
  listaDeUsuarios,
  rotaDoHistoricoDoUsuario,
  usuarioDoAdmin,
  USUARIOS,
} from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

// RF-180: anonimizar é só no site. O aplicativo mostra a conta como ela ficou, sem ações.

const ID = idDoUsuario(1)
const REMOVIDA = usuarioDoAdmin(1, {
  nome: 'Diretor removido 19a8a9876510',
  nome_de_usuario: 'removido:19a8a9876510',
  email: '19a8a9876510@anonimizado.invalid',
  situacao: 'INATIVO',
  com_cargo: false,
  anonimizado: true,
  acoes: [],
})

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

const registro = (acao: string, hora: number) => ({
  acao,
  ator: null,
  justificativa: '',
  criado_em: `2026-12-12T1${hora}:00:00-03:00`,
})

const api = () =>
  apiDaAdministracao(['gerenciar_usuarios'], {
    [USUARIOS]: listaDeUsuarios(REMOVIDA),
    [rotaDoHistoricoDoUsuario(ID)]: () =>
      json(200, [registro('CONTA_ANONIMIZADA', 0), registro('ANONIMIZACAO_REAPLICADA', 1)]),
  })

describe('conta anonimizada', () => {
  it('na lista, mostra o marcador e a situação', async () => {
    await abrirMais(api())
    await fireEvent.press(await screen.findByTestId('mais-usuarios'))
    const linha = within(await screen.findByTestId(`usuario-${ID}`))
    expect(linha.getByText(REMOVIDA.nome)).toBeOnTheScreen()
    expect(linha.getByText('Anonimizada')).toBeOnTheScreen()
    expect(linha.queryByText('Inativo')).toBeNull()
  })

  it('na tela dela, não há ação nem o endereço que não existe', async () => {
    await abrirUsuario(api(), ID)
    await screen.findByRole('header', { name: REMOVIDA.nome })
    expect(screen.getByText('Anonimizada')).toBeOnTheScreen()
    expect(screen.getByText(REMOVIDA.nome_de_usuario)).toBeOnTheScreen()
    expect(screen.queryByText(REMOVIDA.email)).toBeNull()
    for (const nome of ['Desativar', 'Reativar', 'Tornar admin', 'Tirar o papel de admin']) {
      expect(screen.queryByRole('button', { name: nome })).toBeNull()
    }
  })

  it('o histórico dá nome às ações, e não o código', async () => {
    await abrirUsuario(api(), ID)
    await fireEvent.press(await screen.findByRole('button', { name: 'Ver histórico' }))
    expect(await screen.findByText('Conta anonimizada')).toBeOnTheScreen()
    expect(screen.getByText('Anonimização refeita ao restaurar uma cópia')).toBeOnTheScreen()
  })
})
