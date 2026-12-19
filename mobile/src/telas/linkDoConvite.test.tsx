import { QueryClient } from '@tanstack/react-query'
import { act, fireEvent, screen } from '@testing-library/react-native'
import { Alert, Share } from 'react-native'

import { erroDaApi } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { clipboardFalso, limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'
import {
  abrirMais,
  apiDaAdministracao,
  convite,
  CONVITES,
  conviteGerado,
  GERAR_CONVITE,
  idDoConvite,
  LINK_DO_CONVITE,
  listaDeConvites,
  quantos,
  rotaDeRegenerar,
  rotaDeRevogar,
  TOKEN_DO_CONVITE,
} from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@/test/redeFalsa').netInfoFalso)
jest.mock('expo-clipboard', () => jest.requireActual('@/test/comprovantesFalsos').clipboardFalso)

const ID = idDoConvite(1)
const EXPLICACAO =
  'Copie o link e envie ao convidado. Ele só aparece agora, vale 24 horas e serve para um cadastro.'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  definirRede(true)
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrirPorMais(extras: Parameters<typeof apiDaAdministracao>[1] = {}) {
  const api = apiDaAdministracao(['gerenciar_convites'], {
    [GERAR_CONVITE]: conviteGerado(1),
    ...extras,
  })
  await abrirMais(api)
  await fireEvent.press(await screen.findByTestId('mais-convites'))
  await screen.findByRole('header', { name: 'Convites' })
  return api
}

async function gerar() {
  await fireEvent.press(await screen.findByRole('button', { name: 'Gerar convite' }))
  await screen.findByText(LINK_DO_CONVITE)
}

describe('link do convite', () => {
  it('gerar mostra o link uma vez, com a explicação, e recarrega a lista', async () => {
    const api = await abrirPorMais()
    await screen.findByText('Nenhum convite.')
    expect(screen.queryByText(LINK_DO_CONVITE)).toBeNull()
    api.rotas[CONVITES] = listaDeConvites(convite(1))
    await gerar()
    expect(screen.getByText(EXPLICACAO)).toBeOnTheScreen()
    expect(await screen.findByTestId(`convite-${ID}`)).toBeOnTheScreen()
    expect(quantos(api, GERAR_CONVITE)).toBe(1)
  })

  it('"Copiar link" grava o link marcado como sensível', async () => {
    await abrirPorMais()
    await gerar()
    await fireEvent.press(screen.getByRole('button', { name: 'Copiar link' }))
    expect(await screen.findByText('Link copiado.')).toBeOnTheScreen()
    expect(clipboardFalso.gravacoes).toEqual([
      { texto: LINK_DO_CONVITE, opcoes: { android: { isSensitive: true } } },
    ])
  })

  it('"Compartilhar" manda só o link; fechar a folha sem escolher não é erro', async () => {
    const resposta = { action: Share.dismissedAction, activityType: undefined }
    const folha = jest.spyOn(Share, 'share').mockResolvedValue(resposta)
    await abrirPorMais()
    await gerar()
    await fireEvent.press(screen.getByRole('button', { name: 'Compartilhar' }))
    expect(folha).toHaveBeenCalledWith({ message: LINK_DO_CONVITE })
    expect(screen.queryByText('Algo deu errado. Tente de novo.')).toBeNull()
  })

  it('ao sair da tela e voltar, o link não existe mais', async () => {
    await abrirPorMais()
    await gerar()
    await fireEvent.press(screen.getByTestId('convites-voltar'))
    await fireEvent.press(await screen.findByTestId('mais-convites'))
    await screen.findByRole('header', { name: 'Convites' })
    expect(screen.queryByText(LINK_DO_CONVITE)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Copiar link' })).toBeNull()
  })

  it('o link não fica em cache, armazenamento, log nem em outro pedido', async () => {
    const clientes: QueryClient[] = []
    const montar = QueryClient.prototype.mount
    jest.spyOn(QueryClient.prototype, 'mount').mockImplementation(function (this: QueryClient) {
      clientes.push(this)
      montar.call(this)
    })
    const logs = (['log', 'info', 'warn', 'error', 'debug'] as const).map((nivel) =>
      jest.spyOn(console, nivel),
    )
    const api = await abrirPorMais()
    await gerar()
    await fireEvent.press(screen.getByRole('button', { name: 'Copiar link' }))
    await screen.findByText('Link copiado.')

    expect(clientes).not.toHaveLength(0)
    const emCache = clientes.flatMap((cliente) => [
      ...cliente.getQueryCache().getAll().map((item) => [item.queryKey, item.state]),
      ...cliente.getMutationCache().getAll().map((item) => item.state),
    ])
    expect(emCache.length).toBeGreaterThan(0)
    expect(JSON.stringify(emCache)).not.toContain(TOKEN_DO_CONVITE)
    expect(JSON.stringify([...guardado.entries()])).not.toContain(TOKEN_DO_CONVITE)
    expect(JSON.stringify(logs.map((espiao) => espiao.mock.calls))).not.toContain(TOKEN_DO_CONVITE)
    expect(JSON.stringify(api.pedidos)).not.toContain(TOKEN_DO_CONVITE)
  })

  it('regenerar confirmado mostra o link novo; revogar o mesmo convite tira o link da tela', async () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
    const novo = 'http://localhost:8000/cadastro?convite=outro-456'
    await abrirPorMais({
      [CONVITES]: listaDeConvites(convite(1)),
      [rotaDeRegenerar(ID)]: conviteGerado(1, novo),
      [rotaDeRevogar(ID)]: () => new Response('{}', { status: 200 }),
    })
    await fireEvent.press(await screen.findByRole('button', { name: 'Regenerar' }))
    await act(async () => alerta.mock.calls[0]?.[2]?.[1]?.onPress?.())
    expect(await screen.findByText(novo)).toBeOnTheScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Revogar' }))
    await act(async () => alerta.mock.calls[1]?.[2]?.[1]?.onPress?.())
    expect(screen.queryByText(novo)).toBeNull()
  })

  it('uma recusa ao gerar não mostra link', async () => {
    await abrirPorMais({ [GERAR_CONVITE]: erroDaApi(500, 'ERRO', 'Não deu para gerar.') })
    await fireEvent.press(await screen.findByRole('button', { name: 'Gerar convite' }))
    expect(await screen.findByText('Não deu para gerar.')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Copiar link' })).toBeNull()
  })

  it('sem rede, o link mostrado continua copiável e compartilhável, e não se gera outro', async () => {
    const resposta = { action: Share.sharedAction, activityType: undefined }
    const folha = jest.spyOn(Share, 'share').mockResolvedValue(resposta)
    await abrirPorMais()
    await gerar()
    await act(async () => definirRede(false))
    expect(screen.getByRole('button', { name: 'Gerar convite' })).toBeDisabled()
    await fireEvent.press(screen.getByRole('button', { name: 'Copiar link' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Compartilhar' }))
    expect(clipboardFalso.gravacoes).toHaveLength(1)
    expect(folha).toHaveBeenCalledTimes(1)
  })
})
