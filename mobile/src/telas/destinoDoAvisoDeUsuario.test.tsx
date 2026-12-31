import { act, fireEvent, screen } from '@testing-library/react-native'

import { destinoDoItem } from '@/notificacoes/destino'
import { json } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { caixaFalsa, notificacao } from '@/test/caixaFalsa'
import { limparNotificacoes, tocarNoAviso } from '@/test/notificacoesFalsas'
import { MEU_ACESSO } from '@/test/painelFalso'
import { abrirApp } from '@/test/app'
import {
  apiDaAdministracao,
  idDoUsuario,
  listaDeUsuarios,
  quantos,
  usuarioDoAdmin,
  USUARIOS,
} from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const ID = idDoUsuario(1)
const aviso = (itemTipo: string) =>
  notificacao({ titulo: 'Aviso sobre usuário', item_tipo: itemTipo, item_id: ID })

async function abrirPelaCaixa(itemTipo: string) {
  const item = aviso(itemTipo)
  const api = apiDaAdministracao(['gerenciar_usuarios'], {
    ...caixaFalsa([item]).rotas,
    [USUARIOS]: listaDeUsuarios(usuarioDoAdmin(1)),
  })
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  await fireEvent.press(screen.getByRole('tab', { name: /^Avisos/ }))
  await fireEvent.press(await screen.findByText('Aviso sobre usuário'))
  return { api, item }
}

describe('destino dos avisos sobre usuário (RF-160, RF-169)', () => {
  it('só o cadastro concluído tem destino', () => {
    const esperado = { pathname: '/usuario/[id]', params: { id: ID } }
    expect(destinoDoItem('cadastro_de_usuario', ID)).toEqual(esperado)
    for (const tipo of ['conta_propria', 'diretor_desativado', 'usuario']) {
      expect(destinoDoItem(tipo, ID)).toBeNull()
    }
  })

  it('o aviso de cadastro concluído abre o usuário, e "Voltar" leva à caixa', async () => {
    await abrirPelaCaixa('cadastro_de_usuario')

    expect(await screen.findByRole('header', { name: 'Diego Lima' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByTestId('usuario-voltar'))
    expect(await screen.findByRole('button', { name: 'Marcar todas como lidas' })).toBeOnTheScreen()
  })

  it('o toque no push também abre o usuário', async () => {
    const item = aviso('cadastro_de_usuario')
    await abrirApp(
      apiDaAdministracao(['gerenciar_usuarios'], {
        ...caixaFalsa([item]).rotas,
        [USUARIOS]: listaDeUsuarios(usuarioDoAdmin(1)),
      }),
    )
    await screen.findByText(/^Olá/)
    await act(async () => tocarNoAviso(item.id))

    expect(await screen.findByRole('header', { name: 'Diego Lima' })).toBeOnTheScreen()
  })

  it.each(['conta_propria', 'diretor_desativado', 'usuario'])(
    'o aviso "%s" fica na própria notificação',
    async (tipo) => {
      const { api, item } = await abrirPelaCaixa(tipo)

      expect(await screen.findByText(item.texto)).toBeOnTheScreen()
      expect(screen.queryByRole('header', { name: 'Diego Lima' })).toBeNull()
      expect(quantos(api, USUARIOS)).toBe(0)
      expect(screen.queryByText(/ainda não abre/)).toBeNull()
    },
  )

  // Só o texto do aviso diz o que mudou: por isso ele fica aberto, com o caminho ao lado (RF-160).
  it.each(['caixa', 'push'])('o aviso sobre a própria conta leva a "Meu acesso", pela %s', async (origem) => {
    const item = aviso('conta_propria')
    const api = apiDaAdministracao([], {
      ...caixaFalsa([item]).rotas,
      [MEU_ACESSO]: () => json(200, { permissoes: [{ codigo: 'x', nome: 'Gerenciar convites' }] }),
    })
    await abrirApp(api)
    await screen.findByText(/^Olá/)
    if (origem === 'push') await act(async () => tocarNoAviso(item.id))
    else {
      await fireEvent.press(screen.getByRole('tab', { name: /^Avisos/ }))
      await fireEvent.press(await screen.findByText('Aviso sobre usuário'))
    }
    expect(await screen.findByText(item.texto)).toBeOnTheScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Ver meu acesso' }))

    expect(screen).toHavePathname('/perfil')
    expect(await screen.findByText('Gerenciar convites')).toBeOnTheScreen()
    await fireEvent.press(screen.getByTestId('perfil-voltar'))
    expect(await screen.findByText(item.texto)).toBeOnTheScreen()
    await fireEvent.press(screen.getByTestId('notificacao-voltar'))
    expect(await screen.findByRole('button', { name: 'Marcar todas como lidas' })).toBeOnTheScreen()
  })

  it('outro aviso sem destino não oferece "Ver meu acesso"', async () => {
    const { item } = await abrirPelaCaixa('usuario')

    await screen.findByText(item.texto)
    expect(screen.queryByRole('button', { name: 'Ver meu acesso' })).toBeNull()
  })
})
