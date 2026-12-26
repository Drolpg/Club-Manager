import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { router } from 'expo-router'
import { StyleSheet } from 'react-native'

import { apiFalsa, json, semConteudo } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import { apiFinanceiroFalsa, PESSOA_CARLA, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import {
  CATEGORIA_MATERIAL,
  referenciasDoGasto,
  REFERENCIAS,
  rotasDoFormulario,
} from '@/test/formularioDoGastoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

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
jest.mock('expo-image-picker', () => jest.requireActual('@/test/comprovantesFalsos').imagePickerFalso)
jest.mock('expo-document-picker', () => jest.requireActual('@/test/comprovantesFalsos').documentPickerFalso)
jest.mock(
  'expo-image-manipulator',
  () => jest.requireActual('@/test/comprovantesFalsos').imageManipulatorFalso,
)
jest.mock(
  'expo-file-system',
  () => jest.requireActual('@/test/comprovantesFalsos').sistemaDeArquivosComEnviosFalso,
)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  mockEscala = 1
})

type Elemento = { props: { style?: unknown } }
const estilo = (elemento: Elemento) =>
  StyleSheet.flatten(elemento.props.style as never) as Record<string, unknown>

describe('as outras telas de acesso como "Entrar" (RF-001, RNF-21)', () => {
  const rotas = {
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
    'POST /api/v1/acesso/app/convites/consultar/': semConteudo,
  }

  async function abrirLink() {
    await abrirApp(apiFalsa(rotas))
    await fireEvent.press(await screen.findByRole('button', { name: 'Tenho um convite ou um link' }))
    await screen.findByRole('header', { name: 'Abrir um link' })
  }

  it.each([1, 1.3, 2])('têm as medidas da entrada e a volta em link, com a letra a %s', async (escala) => {
    mockEscala = escala
    await abrirLink()
    const conteudo = screen.getByTestId('fluxo-rolagem').props.contentContainerStyle
    expect(estilo({ props: { style: conteudo } })).toMatchObject({
      paddingVertical: 30,
      paddingHorizontal: 24,
      gap: 16,
    })
    expect(estilo(screen.getByTestId('abrir-link-voltar'))).toMatchObject({ backgroundColor: 'transparent' })
    expect(estilo(screen.getByTestId('abrir-link-continuar')).backgroundColor).not.toBe('transparent')
  })

  it('no cadastro, o aviso de privacidade fica num cartão', async () => {
    await abrirLink()
    await fireEvent.changeText(screen.getByLabelText('Link'), 'https://clube.exemplo.org/convite/abc123')
    await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }))
    expect(estilo(await screen.findByTestId('aviso-de-privacidade'))).toMatchObject({
      borderRadius: 22,
      padding: 20,
    })
  })
})

describe('"Pedir gasto" com as peças do modelo (RF-073, RF-165, RNF-21)', () => {
  async function abrir(responder = rotasDoFormulario()) {
    guardado.set('cm.token', 'cma_guardado')
    await abrirApp(apiFinanceiroFalsa(rotasBaseFinanceiro(responder)))
    await screen.findByText(/^Olá/)
    await act(async () => router.push('/gasto/novo'))
  }

  it.each([1, 1.3, 2])('cada parte fica num cartão com título, com a letra a %s', async (escala) => {
    mockEscala = escala
    await abrir(
      rotasDoFormulario({
        [REFERENCIAS]: () =>
          json(
            200,
            referenciasDoGasto({ precisa_indicar_aprovador: true, aprovadores_elegiveis: [PESSOA_CARLA] }),
          ),
      }),
    )
    await screen.findByRole('radio', { name: CATEGORIA_MATERIAL.nome })
    for (const nome of [
      'Categoria de saída',
      'Setor',
      'Itens do gasto',
      'Cotação (opcional)',
      'Aprovador indicado',
    ]) {
      expect(screen.getByRole('header', { name: nome })).toBeOnTheScreen()
    }
    expect(estilo(screen.getByTestId('gasto-itens-cartao'))).toMatchObject({ borderRadius: 22, padding: 20 })
    expect(within(screen.getByTestId('gasto-itens')).getByLabelText('Descrição do item 1')).toBeOnTheScreen()
    const conteudo = screen.getByTestId('pedir-gasto').props.contentContainerStyle
    expect(estilo({ props: { style: conteudo } })).toMatchObject({ paddingHorizontal: 16, gap: 14 })
  })

  it('enquanto carrega, anuncia', async () => {
    await abrir(rotasDoFormulario({ [REFERENCIAS]: () => new Promise<Response>(() => undefined) }))
    expect(await screen.findByLabelText('Carregando')).toBeOnTheScreen()
  })
})
