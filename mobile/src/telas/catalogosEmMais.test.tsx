import { fireEvent, screen, waitFor } from '@testing-library/react-native'

import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { apiDosCatalogos } from '@/test/catalogosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  ACOES_DE_APROVACOES,
  ACOES_DE_COMUNICACAO,
  ACOES_DE_EVENTOS,
  ACOES_DO_FINANCEIRO,
  comAcoes,
} from '@/test/painelFalso'
import { definirRede } from '@/test/redeFalsa'
import { abrirMais, quantos } from '@/test/usuariosFalsos'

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

const BOTOES = [
  'mais-motivos',
  'mais-categorias-financeiras',
  'mais-categorias-de-evento',
  'mais-categorias-de-documento',
  'mais-chaves-pix',
]
const botoes = () => BOTOES.filter((id) => screen.queryByTestId(id))

const ROTAS_DE_ACOES = [ACOES_DE_APROVACOES, ACOES_DO_FINANCEIRO, ACOES_DE_EVENTOS, ACOES_DE_COMUNICACAO]
const NENHUMA = Object.fromEntries(ROTAS_DE_ACOES.map((rota) => [rota, comAcoes()]))

describe('catálogos do clube em "Mais" (RF-169)', () => {
  it('não consulta ações a mais ao abrir "Mais"', async () => {
    const api = apiDosCatalogos()
    await abrirApp(api)
    await screen.findByText(/^Olá/)
    await waitFor(() => {
      for (const rota of ROTAS_DE_ACOES) expect(quantos(api, rota)).toBeGreaterThan(0)
    })
    const antes = ROTAS_DE_ACOES.map((rota) => quantos(api, rota))

    await fireEvent.press(screen.getByRole('tab', { name: 'Mais' }))
    expect(await screen.findByRole('header', { name: 'Administração' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Motivos de decisão' })).toBeOnTheScreen()
    expect(ROTAS_DE_ACOES.map((rota) => quantos(api, rota))).toEqual(antes)
  })

  it('com todos os códigos, mostra os botões dos catálogos', async () => {
    await abrirMais(apiDosCatalogos())
    await screen.findByRole('header', { name: 'Administração' })
    expect(botoes()).toEqual(BOTOES)
  })

  it.each([
    [ACOES_DE_APROVACOES, 'gerenciar_motivos', 'mais-motivos'],
    [ACOES_DO_FINANCEIRO, 'gerenciar_categorias', 'mais-categorias-financeiras'],
    [ACOES_DE_EVENTOS, 'gerenciar_categorias', 'mais-categorias-de-evento'],
    [ACOES_DE_COMUNICACAO, 'gerenciar_categorias', 'mais-categorias-de-documento'],
    [ACOES_DO_FINANCEIRO, 'gerenciar_chaves_pix', 'mais-chaves-pix'],
  ])(
    'só %s com %s mostra %s',
    async (rota, codigo, botao) => {
      const api = apiDosCatalogos({ ...NENHUMA, [rota]: comAcoes(codigo) })
      await abrirMais(api)
      await screen.findByRole('header', { name: 'Administração' })
      expect(botoes()).toEqual([botao])
    },
  )

  it('sem nenhuma ação administrativa, a seção não existe', async () => {
    const api = apiDosCatalogos(NENHUMA)
    await abrirMais(api)
    await waitFor(() => expect(quantos(api, ACOES_DE_APROVACOES)).toBeGreaterThan(0))
    expect(screen.queryByRole('header', { name: 'Administração' })).toBeNull()
    expect(botoes()).toEqual([])
  })

  it.each([
    ['mais-motivos', 'Motivos de decisão', 'motivos-voltar'],
    ['mais-categorias-financeiras', 'Categorias financeiras', 'categorias-financeiras-voltar'],
    ['mais-categorias-de-evento', 'Categorias de evento', 'categorias-de-evento-voltar'],
    ['mais-categorias-de-documento', 'Categorias de documento', 'categorias-de-documento-voltar'],
    ['mais-chaves-pix', 'Chaves Pix', 'chaves-pix-voltar'],
  ])(
    '"%s" abre a tela e "Voltar" leva a "Mais"',
    async (botao, titulo, voltar) => {
      const api = apiDosCatalogos()
      await abrirMais(api)
      await fireEvent.press(await screen.findByTestId(botao))
      expect(await screen.findByRole('header', { name: titulo })).toBeOnTheScreen()
      await fireEvent.press(screen.getByTestId(voltar))
      expect(await screen.findByTestId('mais-sair')).toBeOnTheScreen()
    },
  )
})
