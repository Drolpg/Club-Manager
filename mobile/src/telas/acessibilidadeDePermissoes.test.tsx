import { fireEvent, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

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
} from '@/test/permissoesFalsas'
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

const ID = idDoUsuario(1)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

type Elemento = { props: { style?: unknown; accessibilityLabel?: unknown } }

function conferirAlvo(elemento: Elemento) {
  const bruto = elemento.props.style
  const estilo = typeof bruto === 'function' ? bruto({ pressed: false }) : bruto
  const plano = StyleSheet.flatten(estilo as never) as { minHeight?: number }
  expect(plano.minHeight).toBeGreaterThanOrEqual(44)
  expect(String(elemento.props.accessibilityLabel ?? '').length).toBeGreaterThan(0)
}

const conferirBotoes = (...nomes: string[]) => {
  for (const nome of nomes) conferirAlvo(screen.getByRole('button', { name: nome }))
}

const acompanhamAFonte = (...textos: string[]) => {
  for (const texto of textos) expect(screen.getByText(texto).props.allowFontScaling).not.toBe(false)
}

const cabecalhos = (...nomes: string[]) => {
  for (const nome of nomes) expect(screen.getByRole('header', { name: nome })).toBeOnTheScreen()
}

describe('acessibilidade de permissões (RNF-21)', () => {
  it('em "Cargos", botões são alvos e a situação está escrita', async () => {
    const api = apiDasPermissoes(undefined, {
      [rotaDosItens('cargos')]: listaDeItens(item(1), item(2, { ativo: false })),
    })
    await abrirItens(api, 'cargos')
    await screen.findByText('Item 1')
    conferirBotoes('Voltar', 'Criar', 'Desativar', 'Reativar')
    acompanhamAFonte('Item 1', 'Ativo', 'Inativo')
  })

  it('na tela do usuário, há cabeçalhos, escolhas com papel e acesso total escrito', async () => {
    const api = apiDaAdministracao(['gerenciar_usuarios'], {
      [USUARIOS]: listaDeUsuarios(usuarioDoAdmin(1)),
      [rotaDoDetalhe(ID)]: () => json(200, detalhe()),
      [REFERENCIAS]: () =>
        json(200, referencias({ setores: [{ id: item(3).id, nome: 'Base' }] })),
      [rotaDasSessoes(ID)]: listaDeAparelhos(),
    })
    await abrirUsuario(api, ID)
    await screen.findByRole('radio', { name: 'Sem cargo' })

    cabecalhos('Classificação', 'Cargo', 'Setores', 'Permissões')
    conferirAlvo(screen.getByRole('radio', { name: 'Sem cargo' }))
    conferirAlvo(screen.getByRole('checkbox', { name: 'Base' }))
    conferirBotoes('Salvar classificação', 'Conceder acesso total')
    acompanhamAFonte('Acesso total: não concedido.', 'Nenhuma permissão.')
  })

  it('em "Permissões", seletores e botões são alvos e há um cabeçalho por bloco', async () => {
    const api = apiDasConcessoes({ [CONCESSOES]: () => json(200, [concessao(1)]) })
    await abrirPermissoes(api)
    await screen.findByText('Cargo: Tesoureiro')

    cabecalhos('Permissões', 'Catálogo', 'Conceder uma permissão', 'Concessões ativas')
    conferirBotoes('Voltar', 'Permissão, Escolha…', 'Conceder a, Um cargo', 'Cargo, Escolha…')
    conferirBotoes('Conceder', 'Revogar')
    await fireEvent.press(screen.getByRole('button', { name: 'Permissão, Escolha…' }))
    conferirAlvo(screen.getByRole('radio', { name: 'Gerenciar a marca' }))
    acompanhamAFonte('Muda cores e escudo.', 'Desde', '05/03/2026 14:07')
  })
})
