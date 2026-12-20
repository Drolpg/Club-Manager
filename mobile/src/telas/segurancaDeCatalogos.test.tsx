import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'
import { Alert } from 'react-native'

import { erroDaApi } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { abrirCatalogo, apiDosCatalogos, TIPOS_DE_DECISAO } from '@/test/catalogosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  ACOES_DE_APROVACOES,
  ACOES_DE_COMUNICACAO,
  ACOES_DE_EVENTOS,
  ACOES_DO_FINANCEIRO,
} from '@/test/painelFalso'
import { definirRede } from '@/test/redeFalsa'
import { TELAS, type TelaDoCatalogo } from '@/test/telasDosCatalogos'
import { quantos } from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@/test/redeFalsa').netInfoFalso)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirRede(true)
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const AS_ACOES = [ACOES_DE_APROVACOES, ACOES_DO_FINANCEIRO, ACOES_DE_EVENTOS, ACOES_DE_COMUNICACAO]
const DOS_CATALOGOS = /\/(motivos|tipos-de-decisao|categorias|chaves-pix)\//
const SENSIVEL = /cma_|Categoria \d|Motivo \d|@clube\.example|Clube Exemplo/

async function abrir(tela: TelaDoCatalogo, extras: Parameters<typeof apiDosCatalogos>[0] = {}) {
  const api = apiDosCatalogos({ [tela.lista]: tela.itens, ...extras })
  await abrirCatalogo(api, tela.rota, tela.titulo)
  return api
}

const assentar = () =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(2000)
  })

async function desativar() {
  const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
  await fireEvent.press(screen.getAllByRole('button', { name: 'Desativar' })[0]!)
  await act(async () => alerta.mock.calls[0]?.[2]?.[1]?.onPress?.())
}

describe('segurança dos catálogos no app (RNF-07, RNF-17)', () => {
  it.each(TELAS)('em "$nome", os pedidos levam token e no-store, sem log nem gravação', async (tela) => {
    const saidas = (['log', 'info', 'warn', 'error', 'debug'] as const).map((nivel) =>
      jest.spyOn(console, nivel).mockImplementation(() => undefined),
    )
    const api = apiDosCatalogos({ [tela.lista]: tela.itens })
    const semCache: (string | null)[] = []
    const responder = api.fetch.getMockImplementation()!
    api.fetch.mockImplementation((pedido: Request) => {
      if (DOS_CATALOGOS.test(pedido.url)) semCache.push(pedido.headers.get('Cache-Control'))
      return responder(pedido)
    })
    await abrirCatalogo(api, tela.rota, tela.titulo)
    await screen.findByText(tela.carregado)

    const daTela = api.pedidos.filter((pedido) => DOS_CATALOGOS.test(pedido.rota))
    expect(daTela.map((pedido) => pedido.rota)).toContain(tela.lista)
    expect(daTela.every((pedido) => pedido.autorizacao === 'Bearer cma_guardado')).toBe(true)
    expect(new Set(semCache)).toEqual(new Set(['no-store']))
    expect([...guardado.entries()].filter(([chave]) => chave !== 'cm.token').join(' ')).not.toMatch(SENSIVEL)
    expect(saidas.flatMap((saida) => saida.mock.calls.flat()).join(' ')).not.toMatch(SENSIVEL)
  })

  it.each(TELAS)('em "$nome", um 403 na escrita reconsulta só as ações do módulo', async (tela) => {
    const api = await abrir(tela, {
      [tela.desativar]: erroDaApi(403, 'PERMISSION_DENIED', 'da API'),
    })
    await screen.findByText(tela.carregado)
    const outras = AS_ACOES.filter((rota) => rota !== tela.acoes)
    const contar = () => [...outras, tela.lista].map((rota) => quantos(api, rota))
    const [antes, doModulo] = [contar(), quantos(api, tela.acoes)]

    await desativar()
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(quantos(api, tela.acoes)).toBe(doModulo + 1))
    expect(contar()).toEqual(antes)
  })

  it.each(TELAS)('em "$nome", um 403 na leitura reconsulta as ações do módulo', async (tela) => {
    const api = apiDosCatalogos({ [tela.lista]: erroDaApi(403, 'PERMISSION_DENIED', 'da API') })
    await abrirApp(api)
    await screen.findByText(/^Olá/)
    // O "Início" pergunta as ações mais de uma vez ao abrir: a contagem começa com a entrada assentada.
    await assentar()
    const contar = () => AS_ACOES.map((rota) => quantos(api, rota))
    const antes = contar()

    await act(async () => router.push(tela.rota as never))
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await assentar()
    const esperado = antes.map((total, indice) => total + (AS_ACOES[indice] === tela.acoes ? 1 : 0))
    expect(contar()).toEqual(esperado)
  })

  it.each(TELAS)('em "$nome", um 401 apaga o token e os dados, e volta à entrada', async (tela) => {
    const api = await abrir(tela, { [tela.desativar]: erroDaApi(401, 'NOT_AUTHENTICATED') })
    await screen.findByText(tela.carregado)
    await desativar()

    expect(await screen.findByTestId('entrada-botao-entrar')).toBeOnTheScreen()
    expect(guardado.has('cm.token')).toBe(false)
    expect(screen.queryByText(tela.carregado)).toBeNull()
    expect(quantos(api, tela.desativar)).toBe(1)
  })

  it('um 403 nos tipos de decisão também mostra a mensagem', async () => {
    const api = apiDosCatalogos({ [TIPOS_DE_DECISAO]: erroDaApi(403, 'PERMISSION_DENIED', 'da API') })
    await abrirCatalogo(api, '/motivos', 'Motivos de decisão')
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
  })

  it('nenhuma chave Pix das fábricas e dos testes tem formato de CPF (RN-003)', () => {
    const fontes: string[] = [
      'src/test/catalogosFalsos.ts',
      'src/test/telasDosCatalogos.ts',
      'src/telas/chavesPix.test.tsx',
    ]
    type Leitor = { readFileSync: (caminho: string, codificacao: string) => string }
    const { readFileSync } = jest.requireActual('node:fs') as Leitor
    for (const fonte of fontes) {
      expect(readFileSync(fonte, 'utf8')).not.toMatch(/\d{3}\.\d{3}\.\d{3}-\d{2}|(?<![\d-])\d{11}(?![\d-])/)
    }
  })
})
