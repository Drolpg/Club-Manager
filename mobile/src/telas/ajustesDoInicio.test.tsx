import { screen, waitFor, within } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { apiDoPainel, painelBasico, painelCompleto } from '@/test/painelFalso'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { MARCA_DO_CLUBE, marcaDoClube } from '@/test/marcaFalsa'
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

const ESCONDIDOS = { includeHiddenElements: true }

function estilo(elemento: { props: { style?: unknown } }) {
  return StyleSheet.flatten(elemento.props.style as never) as Record<string, unknown>
}

function marcaCom(tema: string) {
  const { claro, escuro, neutro } = MARCA_DO_CLUBE.temas
  const temas = {
    claro,
    escuro: { ...escuro, '--marca-texto-destaque': '#93B0FF', '--destaque-acao': '#CC0099' },
    neutro: { ...neutro, '--destaque-acao': '#F4F4F5' },
  }
  return { 'GET /api/v1/marca/': marcaDoClube({ temas, tema_padrao: tema }) }
}

describe('ajustes do "Início" ao modelo (RF-168, RNF-21)', () => {
  it.each([
    ['claro', '#93B0FF'],
    ['escuro', '#93B0FF'],
    ['neutro', '#F4F4F5'],
  ])('no tema %s, a barra do saldo é %s: a cor de texto do clube no escuro', async (tema, cor) => {
    await abrirApp(apiDoPainel(painelCompleto(), marcaCom(tema)))
    await screen.findByTestId('destaque')

    await waitFor(() =>
      expect(estilo(screen.getByTestId('grafico-do-saldo-parte-0', ESCONDIDOS)).backgroundColor).toBe(cor),
    )
  })

  it('a linha das não lidas diz "Avisos", como a aba', async () => {
    await abrirApp(apiDoPainel(painelBasico()))

    const linha = within(await screen.findByTestId('linha-notificacoes'))
    expect(linha.getByText('Avisos')).toBeOnTheScreen()
  })
})
