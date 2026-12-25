// No Android de ponta a ponta a janela não encolhe com o teclado: é a tela que cede o espaço dele, senão o
// fim do formulário e o botão de enviar ficam cobertos e fora do alcance da rolagem (RNF-21).
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { type Href, router } from 'expo-router'
import { DeviceEventEmitter, StyleSheet } from 'react-native'

import { apiFalsa, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { detalhe, DETALHE, HISTORICO, ID_DA_SOLICITACAO } from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { DETALHE_DO_COMUNICADO, detalheDoComunicado, ID_DO_COMUNICADO } from '@/test/comunicadosFalsos'
import { REFERENCIAS_DA_COMUNICACAO } from '@/test/documentosFalsos'
import {
  ID_DO_EVENTO,
  REFERENCIAS_DO_EVENTO,
  referenciasDoEvento,
  rotasDoDetalheDoEvento,
} from '@/test/eventosFalsos'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { REFERENCIAS as REFERENCIAS_DO_GASTO, referenciasDoGasto } from '@/test/formularioDoGastoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

// Uma tela de 800 dp, com 24 da barra de status, 60 da barra de abas e o teclado a partir de 500.
const ALTO = 24
const COM_BARRA = 716
const SEM_BARRA = 776
const TOPO_DO_TECLADO = 500

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const area = () => screen.getByTestId('tela-teclado')
const espacoDoTeclado = () => StyleSheet.flatten(area().props.style)?.paddingBottom ?? 0
const medir = (height: number) =>
  fireEvent(area(), 'layout', {
    persist: () => undefined,
    nativeEvent: { layout: { x: 0, y: ALTO, width: 360, height } },
  })
const teclado = (evento: 'keyboardDidShow' | 'keyboardDidHide', screenY: number) =>
  act(async () =>
    DeviceEventEmitter.emit(evento, {
      endCoordinates: { screenX: 0, screenY, width: 360, height: 800 - screenY },
    }),
  )

async function abrir(destino: Href) {
  await abrirApp(
    apiFinanceiroFalsa(
      rotasBaseFinanceiro({
        [DETALHE_DO_COMUNICADO]: () => json(200, detalheDoComunicado()),
        [REFERENCIAS_DA_COMUNICACAO]: () => json(200, { categorias: [], tipos: [], reacoes: [] }),
        [REFERENCIAS_DO_EVENTO]: referenciasDoEvento(),
        ...rotasDoDetalheDoEvento(),
        [REFERENCIAS_DO_GASTO]: () => json(200, referenciasDoGasto()),
        [DETALHE]: () => json(200, detalhe()),
        [HISTORICO]: () => json(200, []),
      }),
    ),
  )
  await screen.findByText(/^Olá/)
  await act(async () => router.push(destino))
}

describe('teclado aberto numa tela com barra de abas (RNF-21)', () => {
  it('cede o espaço do teclado, conta o que a barra deixou e devolve tudo quando ele fecha', async () => {
    await abrir('/comunicado/novo')
    const formulario = await screen.findByTestId('publicar-comunicado')
    expect(within(area()).getByTestId('publicar-comunicado')).toBe(formulario)
    await medir(COM_BARRA)
    expect(espacoDoTeclado()).toBe(0)

    await teclado('keyboardDidShow', TOPO_DO_TECLADO)
    // A barra de abas sai, e a tela cresce até a borda de baixo.
    await medir(SEM_BARRA)
    await waitFor(() => expect(espacoDoTeclado()).toBe(ALTO + SEM_BARRA - TOPO_DO_TECLADO))

    // Outro painel do teclado, mais alto.
    await teclado('keyboardDidShow', TOPO_DO_TECLADO - 40)
    await waitFor(() => expect(espacoDoTeclado()).toBe(ALTO + SEM_BARRA - TOPO_DO_TECLADO + 40))

    await teclado('keyboardDidHide', 800)
    await medir(COM_BARRA)
    await waitFor(() => expect(espacoDoTeclado()).toBe(0))
  })

  it('não soma espaço ao da tela de entrar, que já cede o dela', async () => {
    guardado.clear()
    await abrirApp(
      apiFalsa({
        'GET /api/v1/marca/': marcaDoClube(),
        'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
      }),
    )
    await screen.findByTestId('entrada-senha')
    expect(screen.queryByTestId('tela-teclado')).toBeNull()
  })
})

// Sem isto, o primeiro toque em "Enviar" com o teclado aberto só fecharia o teclado, e nada seria enviado.
describe('primeiro toque com o teclado aberto (RNF-21)', () => {
  it.each([
    ['/comunicado/novo', 'publicar-comunicado'],
    [`/comunicado/${ID_DO_COMUNICADO}/editar`, 'editar-comunicado'],
    ['/documento/novo', 'enviar-documento'],
    ['/documento/ata', 'registrar-ata'],
    ['/evento/novo', 'propor-evento'],
    [`/evento/${ID_DO_EVENTO}/editar`, 'editar-evento'],
    ['/gasto/novo', 'pedir-gasto'],
    [`/solicitacao/${ID_DA_SOLICITACAO}`, 'detalhe-da-solicitacao'],
  ])('em %s, já vale no botão', async (destino, rolagem) => {
    await abrir(destino as Href)
    expect((await screen.findByTestId(rolagem)).props.keyboardShouldPersistTaps).toBe('handled')
  })
})
