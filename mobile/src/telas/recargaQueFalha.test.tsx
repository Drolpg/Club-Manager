import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { abrirCatalogo, apiDosCatalogos, idDoCatalogo } from '@/test/catalogosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { TELAS } from '@/test/telasDosCatalogos'
import {
  abrirUsuario,
  apiDaAdministracao,
  idDoUsuario,
  listaDeUsuarios,
  usuarioDoAdmin,
  USUARIOS,
} from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const FALHA = 'Falha ao recarregar.'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

// O que está na tela pode estar velho: quem vê a lista precisa saber que ela não foi atualizada.
describe('a recarga que falha com a lista já na tela (RF-169)', () => {
  it.each(TELAS)('em $nome, mostra a falha, mantém os itens e deixa tentar de novo', async (tela) => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
    const reativar = tela.desativar
      .replace(idDoCatalogo(1), idDoCatalogo(2))
      .replace('desativar', 'reativar')
    const api = apiDosCatalogos({ [tela.lista]: tela.itens, [reativar]: () => json(200, {}) })
    await abrirCatalogo(api, tela.rota, tela.titulo)
    await screen.findByText(tela.carregado)
    api.rotas[tela.lista] = erroDaApi(500, 'CODIGO_SEM_TEXTO', FALHA)
    await fireEvent.press(screen.getByRole('button', { name: 'Reativar' }))
    // Só as chaves Pix pedem confirmação para reativar.
    await act(async () => alerta.mock.calls[0]?.[2]?.[1]?.onPress?.())

    expect(await screen.findByText(FALHA)).toBeOnTheScreen()
    expect(screen.getByText(tela.carregado)).toBeOnTheScreen()

    api.rotas[tela.lista] = tela.itens
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    await waitFor(() => expect(screen.queryByText(FALHA)).toBeNull())
    expect(screen.getByText(tela.carregado)).toBeOnTheScreen()
  })

  it('no usuário aberto, mostra a falha junto dos dados', async () => {
    const api = apiDaAdministracao([], { [USUARIOS]: listaDeUsuarios(usuarioDoAdmin(1)) })
    await abrirUsuario(api, idDoUsuario(1))
    const rolagem = await screen.findByTestId('usuario-rolagem')
    api.rotas[USUARIOS] = erroDaApi(500, 'CODIGO_SEM_TEXTO', FALHA)
    await act(async () => rolagem.props.refreshControl.props.onRefresh())

    expect(await screen.findByText(FALHA)).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'Diego Lima' })).toBeOnTheScreen()
  })
})
