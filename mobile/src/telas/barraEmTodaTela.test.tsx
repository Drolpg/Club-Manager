// Toda tela com a sessão aberta tem a barra de navegação; as públicas, não. A lista sai dos arquivos de rota:
// uma tela nova entra aqui sozinha.
import { act, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'

import { apiFalsa, json, sessaoAtual } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { caminhosDasTelas } from '@/test/rotasDoApp'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
})

afterEach(() => {
  jest.restoreAllMocks()
})

const { comSessao, publicas } = caminhosDasTelas()

const ID = '0190e000-0000-7000-8000-000000000091'
const comId = (caminho: string) => caminho.replace('[id]', ID)
const barra = () => screen.queryByTestId('barra-de-abas', { includeHiddenElements: false })

const api = () =>
  apiFalsa({
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
    'GET /api/v1/acesso/app/sessao/': sessaoAtual(),
    'GET /api/v1/aprovacoes/acoes/': () => json(200, { acoes: ['ver_solicitacoes'] }),
  })

async function abrirEm(initialUrl: string) {
  const falsa = api()
  jest.spyOn(globalThis, 'fetch').mockImplementation((entrada) => falsa.fetch(entrada as Request))
  await renderRouter('./src/app', { initialUrl })
}

it('a lista tem as 49 telas com sessão e as 7 públicas', () => {
  expect(comSessao).toHaveLength(49)
  expect(publicas).toHaveLength(7)
})

describe('com a sessão aberta', () => {
  it.each(comSessao)('%s tem a barra, com uma aba marcada', async (caminho) => {
    guardado.set('cm.token', 'cma_guardado')
    await abrirApp(api())
    await screen.findByText(/^Olá/)

    await act(async () => router.push(comId(caminho) as never))

    expect(screen).toHavePathname(comId(caminho))
    expect(barra()).toBeOnTheScreen()
    await waitFor(() => expect(screen.getAllByTestId(/^aba-.*-marca$/)).toHaveLength(1))
  })

  const RAIZES: Record<string, string> = {
    '/aprovacoes': 'Aprovações',
    '/financeiro': 'Financeiro',
    '/mais': 'Mais',
    '/notificacoes': 'Avisos',
    '/notificacoes/[id]': 'Avisos',
  }

  it.each(comSessao)('%s, aberta por link com o app fechado, fica na aba certa', async (caminho) => {
    guardado.set('cm.token', 'cma_guardado')
    await abrirEm(comId(caminho))

    const aba = RAIZES[caminho] ?? 'Início'
    expect(await screen.findByRole('tab', { name: aba, selected: true })).toBeOnTheScreen()
  })
})

describe('sem sessão', () => {
  it.each(publicas)('%s não tem a barra', async (caminho) => {
    await abrirEm(caminho)

    await waitFor(() => expect(screen.queryByTestId('abertura')).toBeNull())
    expect(barra()).toBeNull()
  })

  it.each(comSessao)('%s leva à entrada, sem a barra', async (caminho) => {
    await abrirEm(comId(caminho))

    await waitFor(() => expect(screen).toHavePathname('/entrar'))
    expect(barra()).toBeNull()
  })
})
