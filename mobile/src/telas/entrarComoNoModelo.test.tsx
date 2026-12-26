import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { apiFalsa, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { limparArmazenamento } from '@/test/armazenamentoFalso'
import { googleFalso } from '@/test/googleFalso'
import { MARCA_DO_CLUBE, marcaDoClube } from '@/test/marcaFalsa'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'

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

const CLARO: Record<string, string> = MARCA_DO_CLUBE.temas.claro
const ESCONDIDOS = { includeHiddenElements: true }

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  mockEscala = 1
  googleFalso.disponivel.mockResolvedValue(true)
})

afterEach(() => {
  jest.restoreAllMocks()
})

type Elemento = { props: { style?: unknown } }

function estilo(elemento: Elemento) {
  return StyleSheet.flatten(elemento.props.style as never) as Record<string, unknown>
}

async function abrirEntrada(extras: Record<string, Responder> = {}) {
  await abrirApp(
    apiFalsa({
      'GET /api/v1/marca/': marcaDoClube(),
      'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: 'cliente-de-teste' }),
      ...extras,
    }),
  )
  await screen.findByText(MARCA_DO_CLUBE.nome_do_clube)
}

describe('"Entrar" como no modelo aprovado (RF-161, RNF-21)', () => {
  it('o escudo de 52 fica num quadro com a luz do clube, e o nome em Outfit 26', async () => {
    await abrirEntrada()
    const quadro = screen.getByTestId('entrada-escudo')

    expect(estilo(quadro)).toMatchObject({ padding: 22, borderRadius: 28, borderWidth: 1 })
    expect(estilo(within(quadro).getByLabelText('Escudo do clube'))).toMatchObject({ width: 52, height: 52 })
    expect(screen.getByTestId('entrada-escudo-luz', ESCONDIDOS)).toBeTruthy()
    expect(estilo(screen.getByText(MARCA_DO_CLUBE.nome_do_clube))).toMatchObject({
      fontFamily: 'Outfit_600SemiBold',
      fontSize: 26,
      color: CLARO['--texto'],
    })
  })

  it('os campos têm 50 de altura, e o olho é um ícone com o nome do que faz', async () => {
    await abrirEntrada()
    const senha = screen.getByTestId('entrada-senha')

    expect(estilo(senha)).toMatchObject({ minHeight: 50, paddingHorizontal: 14 })
    expect(screen.queryByText(/[◉◎]/)).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Mostrar senha' }))
    expect(screen.getByTestId('entrada-senha').props.secureTextEntry).toBe(false)
    expect(screen.getByRole('button', { name: 'Ocultar senha' })).toBeOnTheScreen()
  })

  it('o Google vem logo abaixo, neutro e sem o "ou"', async () => {
    await abrirEntrada()
    const google = await screen.findByTestId('entrada-botao-google')

    expect(screen.queryByText('ou')).toBeNull()
    await waitFor(() => expect(estilo(google).backgroundColor).toBe(CLARO['--cartao-sutil']))
  })

  it.each([1, 1.3, 2])('com a letra a %s, a senha e o convite são links centrados', async (escala) => {
    mockEscala = escala
    await abrirEntrada()

    for (const nome of ['Esqueci a senha', 'Tenho um convite ou um link']) {
      const link = screen.getByRole('button', { name: nome })
      expect(estilo(link)).toMatchObject({ backgroundColor: 'transparent' })
      expect(estilo(link).minHeight).toBeGreaterThanOrEqual(44)
      expect(estilo(within(link).getByText(nome)).color).toBe(CLARO['--marca-texto-destaque'])
    }
    expect(estilo(screen.getByTestId('entrada-links')).alignItems).toBe('center')
  })

  it('sem rede, os botões que falam com a API param, e os links seguem', async () => {
    await abrirEntrada()
    await act(async () => definirRede(false))

    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Esqueci a senha' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Tenho um convite ou um link' })).toBeEnabled()
    await act(async () => definirRede(true))
  })
})
