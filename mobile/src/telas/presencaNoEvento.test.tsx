import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  APROVADORA,
  apiDeEventos,
  detalheDoEvento,
  HISTORICO_DO_EVENTO,
  ID_DO_EVENTO,
  PRESENCA,
  PROPONENTE,
  rotasDoDetalheDoEvento,
} from '@/test/eventosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@/eventos/relogio', () => ({ hojeDoAparelho: () => new Date(2026, 11, 12, 10, 0) }))

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrirEvento(falsa: ReturnType<typeof apiDeEventos>) {
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(`/evento/${ID_DO_EVENTO}`))
  await screen.findByRole('header', { name: 'Amistoso contra o Vila' })
}

describe('presença no evento (RF-129)', () => {
  it('lista quem vai, quem não vai e quem não respondeu, e responde pela API', async () => {
    const falsa = apiDeEventos(['ver_eventos'], {
      ...rotasDoDetalheDoEvento(),
      [PRESENCA]: () =>
        json(200, { vou: [APROVADORA, PROPONENTE], nao_vou: [], sem_resposta: [], minha: 'VOU' }),
    })
    await abrirEvento(falsa)

    expect(screen.getByText('Vão: Dora Aprovadora')).toBeOnTheScreen()
    expect(screen.getByText('Não vão: ninguém')).toBeOnTheScreen()
    expect(screen.getByText('Não responderam: Paula Proponente')).toBeOnTheScreen()
    const historicos = () => falsa.pedidos.filter((p) => p.rota === HISTORICO_DO_EVENTO).length
    const antes = historicos()

    await fireEvent.press(screen.getByRole('radio', { name: 'Vou' }))

    expect(await screen.findByText('Vão: Dora Aprovadora, Paula Proponente')).toBeOnTheScreen()
    expect(screen.getByText('Não responderam: ninguém')).toBeOnTheScreen()
    const corpos = falsa.pedidos.filter((p) => p.rota === PRESENCA).map((p) => p.corpo)
    expect(corpos).toEqual([{ resposta: 'VOU' }])
    expect(screen.getByRole('radio', { name: 'Vou' }).props.accessibilityState).toEqual({ checked: true })
    await waitFor(() => expect(historicos()).toBeGreaterThan(antes))
  })

  it('tocar na resposta que já é a sua não chama a API', async () => {
    const minha = detalheDoEvento({
      presencas: { vou: [], nao_vou: [PROPONENTE], sem_resposta: [], minha: 'NAO_VOU' },
    })
    const falsa = apiDeEventos(['ver_eventos'], rotasDoDetalheDoEvento(minha))
    await abrirEvento(falsa)

    expect(screen.getByRole('radio', { name: 'Não vou' }).props.accessibilityState).toEqual({ checked: true })
    await fireEvent.press(screen.getByRole('radio', { name: 'Não vou' }))

    expect(falsa.pedidos.some((p) => p.rota === PRESENCA)).toBe(false)
  })

  it('sem responder_presenca, a seção aparece sem os botões', async () => {
    await abrirEvento(apiDeEventos(['ver_eventos'], rotasDoDetalheDoEvento(detalheDoEvento({ acoes: [] }))))

    expect(screen.getByText('Presenças')).toBeOnTheScreen()
    expect(screen.queryByRole('radio', { name: 'Vou' })).toBeNull()
  })

  it.each(['EM_APROVACAO', 'RECUSADO', 'CANCELADO'])('em %s, a seção não aparece', async (situacao) => {
    await abrirEvento(
      apiDeEventos(['ver_eventos'], rotasDoDetalheDoEvento(detalheDoEvento({ situacao, acoes: [] }))),
    )

    expect(screen.queryByTestId('evento-presencas')).toBeNull()
  })
})
