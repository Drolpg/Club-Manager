import { act, fireEvent, screen } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { json } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'
import {
  abrirUsuario,
  aparelho,
  apiDaAdministracao,
  idDoUsuario,
  listaDeAparelhos,
  listaDeUsuarios,
  quantos,
  rotaDaAcaoNoUsuario,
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
const SESSOES = rotaDasSessoes(ID)
const DESATIVAR = rotaDaAcaoNoUsuario(ID, 'desativar')

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirRede(true)
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

describe('desativar encerra as sessões (RF-152, RN-028)', () => {
  it('a seção de aparelhos é recarregada e deixa de mostrar a sessão encerrada', async () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
    const inativo = usuarioDoAdmin(1, { situacao: 'INATIVO', acoes: ['reativar'] })
    const api = apiDaAdministracao(['gerenciar_usuarios'], {
      [USUARIOS]: listaDeUsuarios(usuarioDoAdmin(1)),
      [SESSOES]: listaDeAparelhos(aparelho(1)),
      [DESATIVAR]: () => json(200, inativo),
    })
    await abrirUsuario(api, ID)
    await screen.findByText('Aparelho 1 · Android')

    api.rotas[USUARIOS] = listaDeUsuarios(inativo)
    api.rotas[SESSOES] = listaDeAparelhos()
    await fireEvent.press(screen.getByTestId('usuario-desativar'))
    await act(async () => alerta.mock.calls.at(-1)?.[2]?.[1]?.onPress?.())

    expect(await screen.findByText('Nenhum aparelho com sessão ativa.')).toBeOnTheScreen()
    expect(screen.queryByText('Aparelho 1 · Android')).toBeNull()
    expect(quantos(api, DESATIVAR)).toBe(1)
    expect(quantos(api, SESSOES)).toBe(2)
  })
})
