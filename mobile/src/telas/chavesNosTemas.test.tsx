import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router, type Href } from 'expo-router'

import { MARCA_NEUTRA } from '@/marca/marcaNeutra'
import { json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { contraste, desenhoDaChave } from '@/test/contraste'
import { apiDeEventos, REFERENCIAS_DO_EVENTO, referenciasDoEvento } from '@/test/eventosFalsos'
import { marcaDoClube } from '@/test/marcaFalsa'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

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

const acoes = (...lista: string[]) => () => json(200, { acoes: lista })
const pagina = () => json(200, { itens: [], tem_mais: false })

async function abrir(extras: Record<string, Responder> = {}) {
  await abrirApp(
    apiDeEventos(['ver_eventos', 'propor_evento'], {
      'GET /api/v1/aprovacoes/acoes/': acoes('ver_solicitacoes'),
      'GET /api/v1/aprovacoes/fila/': () => json(200, []),
      'GET /api/v1/aprovacoes/tipos/': () => json(200, []),
      'GET /api/v1/aprovacoes/solicitacoes/': pagina,
      'GET /api/v1/financeiro/acoes/': acoes('ver_cobrancas', 'criar_cobrancas_em_lote'),
      'GET /api/v1/financeiro/categorias/': () => json(200, []),
      'GET /api/v1/financeiro/cobrancas/': pagina,
      'GET /api/v1/financeiro/pessoas/': () => json(200, []),
      'GET /api/v1/notificacoes/': pagina,
      'GET /api/v1/notificacoes/preferencias/': () =>
        json(200, { aviso_na_tela: true, email_informativos: false, push: true }),
      [REFERENCIAS_DO_EVENTO]: referenciasDoEvento(),
      ...extras,
    }),
  )
  await screen.findByText(/^Olá/)
}

const ir = (rota: Href) => act(async () => router.push(rota))
const tocar = async (papel: 'tab' | 'button', name: string) =>
  fireEvent.press(await screen.findByRole(papel, { name }))

describe('as chaves aparecem no cartão nos três temas (RNF-21)', () => {
  const CHAVES: readonly [string, () => Promise<unknown>][] = [
    ['lote-todos-com-cargo', () => ir('/cobranca/lote')],
    ['evento-campo-custo', () => ir('/evento/novo')],
    ['mais-email-informativos', () => tocar('tab', 'Mais')],
    [
      'aprovacoes-so-as-minhas',
      async () => {
        await tocar('tab', 'Aprovações')
        await tocar('tab', 'Todas')
        await tocar('button', 'Filtros')
      },
    ],
    [
      'cobrancas-so-inadimplentes',
      async () => {
        await tocar('tab', 'Financeiro')
        await tocar('tab', 'Gestão')
        await tocar('button', 'Filtros')
      },
    ],
  ]
  const CASOS = CHAVES.flatMap(([id, chegar]) =>
    (['claro', 'escuro', 'neutro'] as const).map((tema) => [id, tema, chegar] as const),
  )

  it.each(CASOS)('%s, desligada, no tema %s', async (id, tema, chegar) => {
    const marca = marcaDoClube({ temas: MARCA_NEUTRA.temas, tema_padrao: tema })
    await abrir({ 'GET /api/v1/marca/': marca })
    await chegar()

    const chave = await screen.findByTestId(id)
    expect(chave.props).toMatchObject({ accessibilityRole: 'switch', on: false })
    const tokens = MARCA_NEUTRA.temas[tema]
    const cor = (parte: 'trilho' | 'bolinha') => String(desenhoDaChave(id)[parte].backgroundColor)
    await waitFor(() => expect(cor('trilho')).toBe(tokens['--borda-campo']))
    expect(contraste(cor('trilho'), tokens['--cartao-fundo']!)).toBeGreaterThanOrEqual(3)
    expect(contraste(cor('bolinha'), cor('trilho'))).toBeGreaterThanOrEqual(3)
  })
})
