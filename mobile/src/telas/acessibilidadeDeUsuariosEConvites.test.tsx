import { fireEvent, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { json } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  abrirAvisoDoPerfil,
  abrirConvites,
  abrirMais,
  abrirUsuario,
  aparelho,
  apiDaAdministracao,
  convite,
  CONVITES,
  idDoUsuario,
  listaDeAparelhos,
  listaDeConvites,
  listaDeUsuarios,
  rotaDasSessoes,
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

const ID = idDoUsuario(1)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

type Elemento = { props: { style?: unknown; accessibilityLabel?: unknown; accessibilityRole?: unknown } }

function conferirAlvo(elemento: Elemento) {
  const bruto = elemento.props.style
  const estilo = typeof bruto === 'function' ? bruto({ pressed: false }) : bruto
  const plano = StyleSheet.flatten(estilo as never) as { minHeight?: number }
  expect(plano.minHeight).toBeGreaterThanOrEqual(44)
  expect(String(elemento.props.accessibilityLabel ?? '').length).toBeGreaterThan(0)
  expect(elemento.props.accessibilityRole).toBe('button')
}

const conferirBotoes = (...nomes: string[]) => {
  for (const nome of nomes) conferirAlvo(screen.getByRole('button', { name: nome }))
}

const acompanhamAFonte = (...textos: string[]) => {
  for (const texto of textos) expect(screen.getByText(texto).props.allowFontScaling).not.toBe(false)
}

const criarApi = () =>
  apiDaAdministracao(['gerenciar_usuarios', 'gerenciar_convites'], {
    [USUARIOS]: listaDeUsuarios(usuarioDoAdmin(1)),
    [CONVITES]: listaDeConvites(convite(1)),
    [rotaDasSessoes(ID)]: listaDeAparelhos(aparelho(1)),
    [rotaDoHistoricoDoUsuario(ID)]: () => json(200, []),
  })

describe('acessibilidade de usuários e convites (RNF-21)', () => {
  it('"Mais" tem os três botões novos como alvos com papel e rótulo', async () => {
    await abrirMais(criarApi())
    await screen.findByTestId('mais-usuarios')
    conferirBotoes('Usuários', 'Convites', 'Meus aparelhos')
    expect(screen.getByRole('header', { name: 'Administração' })).toBeOnTheScreen()
  })

  it('na tela do usuário, títulos são cabeçalhos, botões são alvos e a situação está escrita', async () => {
    await abrirUsuario(criarApi(), ID)
    await screen.findByText('Aparelho 1 · Android')

    for (const nome of ['Diego Lima', 'Cadastro', 'Aparelhos']) {
      expect(screen.getByRole('header', { name: nome })).toBeOnTheScreen()
    }
    conferirBotoes('Voltar', 'Desativar', 'Tornar admin', 'Encerrar', 'Encerrar todas')
    conferirBotoes('Ver perfil', 'Ver histórico')
    acompanhamAFonte('Ativo', 'Aparelho 1 · Android', 'Entrou em 10/12/2026 08:15')
  })

  it('no aviso do perfil, os dois botões são alvos e o texto acompanha a fonte', async () => {
    await abrirAvisoDoPerfil(criarApi(), ID)
    conferirBotoes('Voltar', 'Ver perfil', 'Cancelar')
    acompanhamAFonte('Esta consulta fica registrada na auditoria.')
  })

  it('em "Convites", todo botão é um alvo e a situação está escrita', async () => {
    await abrirConvites(criarApi())
    await screen.findByText('Ativo')
    conferirBotoes('Voltar', 'Gerar convite', 'Regenerar', 'Revogar', 'Ver histórico')
    acompanhamAFonte('Ativo', 'Gerado por Carla Admin')
    await fireEvent.press(screen.getByRole('button', { name: 'Ver histórico' }))
    expect(await screen.findByRole('header', { name: 'Histórico' })).toBeOnTheScreen()
  })
})
