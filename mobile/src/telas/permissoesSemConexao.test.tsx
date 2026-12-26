import { act, fireEvent, screen } from '@testing-library/react-native'

import { json } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  abrirItens,
  abrirPermissoes,
  apiDasConcessoes,
  apiDasPermissoes,
  concessao,
  CONCESSOES,
  detalhe,
  item,
  listaDeItens,
  REFERENCIAS,
  referencias,
  rotaDoDetalhe,
  rotaDosItens,
  type Tipo,
} from '@/test/permissoesFalsas'
import { definirRede } from '@/test/redeFalsa'
import {
  abrirUsuario,
  apiDaAdministracao,
  idDoUsuario,
  listaDeAparelhos,
  listaDeUsuarios,
  rotaDasSessoes,
  usuarioDoAdmin,
  USUARIOS,
} from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@/test/redeFalsa').netInfoFalso)

const ID = idDoUsuario(1)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirRede(true)
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
  definirRede(true)
})

const semRede = () => act(async () => definirRede(false))

function conferirBloqueio(...nomes: string[]) {
  expect(screen.getAllByTestId('faixa-sem-conexao').length).toBeGreaterThan(0)
  for (const nome of nomes) expect(screen.getByRole('button', { name: nome })).toBeDisabled()
}

describe('permissões sem conexão (RF-171)', () => {
  const ITENS: Tipo[] = ['cargos', 'setores']
  it.each(ITENS)('em "%s", o carregado continua e a API fica bloqueada', async (tipo) => {
    const api = apiDasPermissoes(undefined, {
      [rotaDosItens(tipo)]: listaDeItens(item(1), item(2, { ativo: false })),
    })
    await abrirItens(api, tipo)
    await fireEvent.press(await screen.findByTestId(`item-renomear-${item(1).id}`))
    await semRede()

    expect(screen.getByText('Item 2')).toBeOnTheScreen()
    conferirBloqueio('Criar', 'Salvar', 'Desativar', 'Reativar')
  })

  it('na tela do usuário, classificação e acesso total ficam bloqueados', async () => {
    const api = apiDaAdministracao(['gerenciar_usuarios'], {
      [USUARIOS]: listaDeUsuarios(usuarioDoAdmin(1)),
      [rotaDoDetalhe(ID)]: () => json(200, detalhe()),
      [REFERENCIAS]: () => json(200, referencias()),
      [rotaDasSessoes(ID)]: listaDeAparelhos(),
    })
    await abrirUsuario(api, ID)
    await screen.findByRole('button', { name: 'Salvar classificação' })
    await semRede()

    expect(screen.getByText('Acesso total: não concedido.')).toBeOnTheScreen()
    conferirBloqueio('Salvar classificação', 'Conceder acesso total')
  })

  it('em "Permissões", conceder e revogar ficam bloqueados', async () => {
    const api = apiDasConcessoes({ [CONCESSOES]: () => json(200, [concessao(1)]) })
    await abrirPermissoes(api)
    await screen.findByRole('button', { name: 'Revogar' })
    await fireEvent.press(screen.getByRole('button', { name: 'Permissão, Escolha…' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Gerenciar a marca' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Cargo, Escolha…' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Tesoureiro' }))
    await semRede()

    expect(screen.getByText('Cargo: Tesoureiro')).toBeOnTheScreen()
    conferirBloqueio('Conceder', 'Revogar')
  })
})
