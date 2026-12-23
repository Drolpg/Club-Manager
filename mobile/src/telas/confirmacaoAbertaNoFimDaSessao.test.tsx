// O diálogo aberto quando a sessão acaba não vale mais: nada é pedido ao aparelho nem enviado (ADR-027).
import { act, fireEvent, screen } from '@testing-library/react-native'
import { Alert, type AlertButton } from 'react-native'

import { erroDaApi, semConteudo } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { FINS_DA_SESSAO, prepararFimDaSessao } from '@/test/fimDaSessao'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { pedidosDeConfirmacao } from '@/test/protecaoFalsa'
import { definirRede } from '@/test/redeFalsa'
import {
  abrirMais,
  abrirUsuario,
  aparelho,
  apiDaAdministracao,
  idDoAparelho,
  idDoUsuario,
  listaDeAparelhos,
  listaDeUsuarios,
  quantos,
  rotaDaAcaoNoUsuario,
  rotaDasSessoes,
  rotaDeEncerrarSessao,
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
  prepararFimDaSessao()
})

afterEach(() => {
  jest.restoreAllMocks()
})

/** Toca no botão e deixa o diálogo aberto: devolve o toque em "confirmar", para depois. */
async function abrirDialogo(botao: Parameters<typeof fireEvent.press>[0]) {
  const alerta = jest.mocked(Alert.alert)
  const tocarSozinho = alerta.getMockImplementation() as typeof Alert.alert
  alerta.mockImplementation(() => undefined)
  await fireEvent.press(botao)
  const botoes = alerta.mock.calls.at(-1)?.[2] as AlertButton[]
  alerta.mockImplementation(tocarSozinho)
  return () => act(async () => botoes.find((item) => item.style === 'destructive')?.onPress?.())
}

describe.each(FINS_DA_SESSAO)('diálogo aberto quando a sessão acaba por $fim', ({ encerrar }) => {
  it('a ação sensível não pede a confirmação do aparelho nem envia', async () => {
    const rota = rotaDaAcaoNoUsuario(ID, 'tornar-admin')
    const api = apiDaAdministracao(['gerenciar_usuarios'], {
      [USUARIOS]: listaDeUsuarios(usuarioDoAdmin(1)),
      [rotaDasSessoes(ID)]: listaDeAparelhos(),
      [rota]: erroDaApi(500, 'INTERNAL_ERROR'),
    })
    await abrirUsuario(api, ID)
    const confirmar = await abrirDialogo(await screen.findByRole('button', { name: 'Tornar admin' }))

    await encerrar(api)
    await confirmar()

    expect(pedidosDeConfirmacao).toHaveLength(0)
    expect(quantos(api, rota)).toBe(0)
    expect(screen.queryByText(/confirmação/i)).toBeNull()
  })

  it('a confirmação simples não envia', async () => {
    const rota = rotaDeEncerrarSessao(idDoAparelho(2))
    const api = apiDaAdministracao([], {
      [rotaDasSessoes()]: listaDeAparelhos(aparelho(1, { atual: true }), aparelho(2)),
      [rota]: semConteudo,
    })
    await abrirMais(api)
    await fireEvent.press(screen.getByRole('button', { name: 'Meus aparelhos' }))
    await screen.findByText('Aparelho 2 · Android')
    const confirmar = await abrirDialogo(screen.getByTestId(`aparelho-encerrar-${idDoAparelho(2)}`))

    await encerrar(api)
    await confirmar()

    expect(quantos(api, rota)).toBe(0)
    expect(screen.queryByText(/confirmação/i)).toBeNull()
    expect(pedidosDeConfirmacao).toHaveLength(0)
  })
})
