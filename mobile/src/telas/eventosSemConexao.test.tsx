import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import {
  apiDeEventos,
  CALENDARIO,
  CANCELAR,
  detalheDoEvento,
  eventoDaLista,
  eventoDoCalendario,
  ID_DO_EVENTO,
  LISTA_DE_EVENTOS,
  paginaDeEventos,
  PRESENCA,
  PROPOR,
  REFERENCIAS_DO_EVENTO,
  referenciasDoEvento,
  rotasDoDetalheDoEvento,
} from '@/test/eventosFalsos'
import { REFERENCIAS, referenciasDoGasto } from '@/test/formularioDoGastoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@/eventos/relogio', () => ({ hojeDoAparelho: () => new Date(2026, 11, 12, 10, 0) }))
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

const FAIXA = 'Sem conexão. Você vê o que já foi carregado; as ações voltam com a conexão.'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
  definirRede(true)
})

const desabilitado = (testID: string) => screen.getByTestId(testID).props.accessibilityState?.disabled

async function abrirEvento(falsa: ReturnType<typeof apiDeEventos>) {
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(`/evento/${ID_DO_EVENTO}`))
  await screen.findByTestId('detalhe-do-evento')
}

describe('eventos sem conexão (RF-171)', () => {
  it('a agenda e a lista carregadas continuam, com a troca de mês e Carregar mais bloqueadas', async () => {
    await abrirApp(
      apiDeEventos(['ver_eventos'], {
        [CALENDARIO]: () => json(200, [eventoDoCalendario()]),
        [LISTA_DE_EVENTOS]: paginaDeEventos([eventoDaLista()], true),
      }),
    )
    await fireEvent.press(await screen.findByRole('button', { name: 'Eventos' }))
    await screen.findByText('Amistoso contra o Vila')

    await act(async () => definirRede(false))
    expect(await screen.findByText(FAIXA)).toBeOnTheScreen()
    expect(screen.getByText('Amistoso contra o Vila')).toBeOnTheScreen()
    expect(desabilitado('agenda-anterior')).toBe(true)
    expect(desabilitado('agenda-proximo')).toBe(true)

    await fireEvent.press(screen.getByRole('tab', { name: 'Todos os eventos' }))
    expect(await screen.findByText(FAIXA)).toBeOnTheScreen()
    await act(async () => definirRede(true))
    await screen.findByTestId('eventos-carregar-mais')
    await act(async () => definirRede(false))
    expect(desabilitado('eventos-carregar-mais')).toBe(true)
  })

  it('no detalhe, a presença e o Confirmar ficam bloqueados; o digitado fica; a navegação não', async () => {
    const falsa = apiDeEventos(['ver_eventos'], {
      ...rotasDoDetalheDoEvento(detalheDoEvento({ acoes: ['responder_presenca', 'cancelar'] })),
      [CANCELAR]: () => json(200, detalheDoEvento({ acoes: [] })),
    })
    await abrirEvento(falsa)
    await fireEvent.press(screen.getByTestId('evento-acao-cancelar'))
    await fireEvent.changeText(screen.getByTestId('evento-campo-motivo-cancelamento'), 'Chuva forte')

    await act(async () => definirRede(false))
    expect(await screen.findByText(FAIXA)).toBeOnTheScreen()
    expect(desabilitado('evento-presenca-vou')).toBe(true)
    expect(desabilitado('evento-confirmar-cancelar')).toBe(true)
    await fireEvent.press(screen.getByTestId('evento-presenca-vou'))
    expect(falsa.pedidos.some((p) => p.rota === PRESENCA)).toBe(false)
    expect(screen.getByTestId('evento-campo-motivo-cancelamento').props.value).toBe('Chuva forte')
    expect(desabilitado('evento-solicitacao-ver')).toBeFalsy()

    await act(async () => definirRede(true))
    await waitFor(() => expect(desabilitado('evento-confirmar-cancelar')).toBe(false))
    await fireEvent.press(screen.getByTestId('evento-confirmar-cancelar'))
    expect(await screen.findByText('Pronto: o evento foi atualizado.')).toBeOnTheScreen()
  })

  it('propor bloqueia o envio sem rede e mantém o digitado', async () => {
    const falsa = apiDeEventos(['ver_eventos', 'propor_evento'], {
      [REFERENCIAS_DO_EVENTO]: referenciasDoEvento(),
    })
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    await act(async () => router.push('/evento/novo'))
    await fireEvent.changeText(await screen.findByTestId('evento-campo-titulo'), 'Festa')

    await act(async () => definirRede(false))
    expect(await screen.findByText(FAIXA)).toBeOnTheScreen()
    expect(desabilitado('propor-evento-enviar')).toBe(true)
    expect(screen.getByTestId('evento-campo-titulo').props.value).toBe('Festa')
    expect(falsa.pedidos.some((p) => p.rota === PROPOR)).toBe(false)
  })

  it('no orçamento, os botões da cotação e o Confirmar ficam bloqueados sem rede', async () => {
    await abrirEvento(
      apiDeEventos(['ver_eventos'], {
        ...rotasDoDetalheDoEvento(detalheDoEvento({ envolve_custo: true, acoes: ['vincular_orcamento'] })),
        [REFERENCIAS]: () => json(200, referenciasDoGasto()),
      }),
    )
    await fireEvent.press(screen.getByTestId('evento-acao-vincular_orcamento'))
    await screen.findByRole('button', { name: 'Tirar foto' })

    await act(async () => definirRede(false))
    expect(await screen.findByText(FAIXA)).toBeOnTheScreen()
    for (const nome of ['Tirar foto', 'Escolher da galeria', 'Escolher arquivo']) {
      expect(screen.getByRole('button', { name: nome }).props.accessibilityState?.disabled).toBe(true)
    }
    expect(desabilitado('evento-confirmar-vincular_orcamento')).toBe(true)
  })
})
