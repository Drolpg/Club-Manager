import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { caixaFalsa, notificacao } from '@/test/caixaFalsa'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { apiDoPerfil, cobrancaDoPerfil, eventoDoPerfil, PERFIL, perfil } from '@/test/painelFalso'

let mockEscala = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 3, fontScale: mockEscala }),
}))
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
  mockEscala = 1
})

afterEach(() => {
  jest.restoreAllMocks()
})

type Elemento = { props: { style?: unknown } }
const estilo = (elemento: Elemento) =>
  StyleSheet.flatten(elemento.props.style as never) as Record<string, unknown>
const oculto = { includeHiddenElements: true }

async function abrirAba(nome: string | RegExp, extras: Record<string, Responder> = {}) {
  const api = apiDoPerfil(extras)
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  await fireEvent.press(await screen.findByRole('tab', { name: nome }))
  return api
}

describe('Avisos como no modelo (RF-120, RNF-21)', () => {
  const nova = notificacao({ titulo: 'Convite aceito', texto: 'Carla entrou.' })
  const lida = notificacao({ titulo: 'Papel novo', lida_em: '2026-11-20T16:00:00Z' })

  it('é um cartão só, com ícone redondo em cada linha e o selo só nas novas', async () => {
    await abrirAba(/^Avisos/, caixaFalsa([nova, lida]).rotas)
    const linha = await screen.findByTestId(`caixa-item-${nova.id}`)

    expect(estilo(screen.getByTestId(`linha-${nova.id}`))).toMatchObject({ borderTopLeftRadius: 22 })
    expect(estilo(screen.getByTestId(`linha-${lida.id}`))).toMatchObject({ borderBottomLeftRadius: 22 })
    expect(estilo(screen.getByTestId(`caixa-item-${nova.id}-icone`, oculto))).toMatchObject({
      width: 42,
      borderRadius: 21,
    })
    expect(within(linha).getByLabelText('Nova')).toBeOnTheScreen()
    expect(String(linha.props.accessibilityLabel)).toMatch(/^Nova, Convite aceito, Carla entrou\., \d{2}\//)
    const daLida = screen.getByTestId(`caixa-item-${lida.id}`)
    expect(String(daLida.props.accessibilityLabel)).toMatch(/^Papel novo,/)
  })

  it('enquanto carrega, anuncia', async () => {
    await abrirAba(/^Avisos/, { 'GET /api/v1/notificacoes/': () => new Promise<Response>(() => undefined) })
    expect(await screen.findByLabelText('Carregando')).toBeOnTheScreen()
  })

  it('a notificação aberta traz o título no destaque e o texto num cartão', async () => {
    await abrirAba(/^Avisos/, caixaFalsa([nova]).rotas)
    await fireEvent.press(await screen.findByTestId(`caixa-item-${nova.id}`))
    const destaque = await screen.findByTestId('destaque-da-notificacao')

    expect(within(destaque).getByRole('header', { name: 'Convite aceito' })).toBeOnTheScreen()
    expect(screen.getByText('‹ Voltar')).toBeOnTheScreen()
    expect(within(destaque).queryByText('Carla entrou.')).toBeNull()
    expect(screen.getByText('Carla entrou.')).toBeOnTheScreen()
  })
})

describe('Mais como no modelo (RF-167, RNF-21)', () => {
  const ACOES = 'GET /api/v1/acesso/acoes/'

  it('tem o título da tela e cada grupo num cartão de linhas com ícone', async () => {
    await abrirAba('Mais', {
      [ACOES]: () => json(200, { acoes: ['gerenciar_usuarios', 'gerenciar_convites'] }),
    })

    expect(estilo(screen.getByRole('header', { name: 'Mais' })).fontSize).toBe(30)
    for (const chave of ['perfil', 'relatorios', 'aparelhos', 'usuarios', 'convites']) {
      await screen.findByTestId(`mais-${chave}`)
      const icone = screen.getByTestId(`mais-${chave}-icone`, oculto)
      expect(estilo(icone)).toMatchObject({ width: 42, height: 42 })
    }
    expect(estilo(screen.getByTestId('mais-grupo-administracao'))).toMatchObject({
      borderRadius: 22,
      paddingHorizontal: 16,
      paddingVertical: 6,
    })
  })
})

describe('Meu perfil como no modelo (RF-167, RF-100, RNF-21)', () => {
  const cobrancas = { itens: [cobrancaDoPerfil(1)], tem_mais: false }
  const eventos = { itens: [eventoDoPerfil(1)], tem_mais: false }

  async function abrirPerfil(extras: Record<string, Responder> = {}) {
    const api = await abrirAba('Mais', {
      [PERFIL]: () => json(200, perfil({ cobrancas, eventos })),
      ...extras,
    })
    await fireEvent.press(await screen.findByRole('button', { name: 'Meu perfil' }))
    return api
  }

  it('cobranças e eventos são linhas de um cartão, com ícone redondo', async () => {
    await abrirPerfil()
    const evento = await screen.findByRole('button', { name: /^Evento 1,/ })
    expect(estilo(evento).borderWidth).toBeUndefined()
    for (const grupo of ['perfil-cobrancas', 'perfil-eventos']) {
      expect(estilo(screen.getByTestId(grupo))).toMatchObject({ borderRadius: 22, paddingVertical: 6 })
    }
  })

  it('enquanto carrega, anuncia; em falha, "Tentar de novo" recupera', async () => {
    let falhar: () => void = () => undefined
    const api = await abrirPerfil({
      [PERFIL]: () =>
        new Promise((resolver) => {
          falhar = () => resolver(erroDaApi(500, 'INTERNAL_ERROR')() as Response)
        }),
    })
    expect((await screen.findAllByLabelText('Carregando')).length).toBeGreaterThan(0)
    await act(async () => falhar())
    const tentar = await screen.findByRole('button', { name: 'Tentar de novo' })
    api.rotas[PERFIL] = () => json(200, perfil({ cobrancas, eventos }))
    await fireEvent.press(tentar)
    expect(await screen.findByText('Mensalidade 1')).toBeOnTheScreen()
  })
})
