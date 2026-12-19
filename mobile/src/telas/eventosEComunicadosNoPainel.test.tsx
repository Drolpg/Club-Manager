import { fireEvent, screen } from '@testing-library/react-native'

import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  apiDoPainel,
  comAcoes,
  painelCompleto,
  ACOES_DE_COMUNICACAO,
  ACOES_DE_EVENTOS,
  ID_DO_COMUNICADO_DO_PAINEL,
  ID_DO_EVENTO_DO_PAINEL,
} from '@/test/painelFalso'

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

describe('próximos eventos e últimos comunicados no painel (RF-168)', () => {
  it('mostra o título como texto, a data e a hora recortadas e "Fixado"', async () => {
    await abrirApp(apiDoPainel())

    expect(await screen.findByText('Festa de <b>fim</b> de ano')).toBeOnTheScreen()
    expect(screen.getByText('28/12/2026 19:30 · Social')).toBeOnTheScreen()
    expect(screen.getByText('Aviso da diretoria')).toBeOnTheScreen()
    expect(screen.getByText('10/12/2026 08:05 · Fixado')).toBeOnTheScreen()
  })

  it('o toque abre o evento', async () => {
    await abrirApp(apiDoPainel())

    await fireEvent.press(await screen.findByRole('button', { name: /^Festa de/ }))

    expect(screen).toHavePathname(`/evento/${ID_DO_EVENTO_DO_PAINEL}`)
  })

  it('o toque abre o comunicado', async () => {
    await abrirApp(apiDoPainel())

    await fireEvent.press(await screen.findByRole('button', { name: /^Aviso da diretoria/ }))

    expect(screen).toHavePathname(`/comunicado/${ID_DO_COMUNICADO_DO_PAINEL}`)
  })

  it('"Ver eventos" e "Ver feed" só com o que as ações gerais informam', async () => {
    await abrirApp(apiDoPainel())

    await screen.findByText('Aviso da diretoria')
    expect(screen.queryByRole('button', { name: 'Ver eventos' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Ver feed' })).toBeNull()
  })

  it('"Ver eventos" abre a área de eventos', async () => {
    await abrirApp(apiDoPainel(painelCompleto(), { [ACOES_DE_EVENTOS]: comAcoes('ver_eventos') }))

    await fireEvent.press(await screen.findByRole('button', { name: 'Ver eventos' }))

    expect(screen).toHavePathname('/eventos')
  })

  it('"Ver feed" abre o feed', async () => {
    await abrirApp(apiDoPainel(painelCompleto(), { [ACOES_DE_COMUNICACAO]: comAcoes('ver_feed') }))

    await fireEvent.press(await screen.findByRole('button', { name: 'Ver feed' }))

    expect(screen).toHavePathname('/feed')
  })

  it('sem nada, mostra os textos de lista vazia', async () => {
    await abrirApp(apiDoPainel(painelCompleto({ proximos_eventos: [], ultimos_comunicados: [] })))

    expect(await screen.findByText('Nenhum evento publicado pela frente.')).toBeOnTheScreen()
    expect(screen.getByText('Nenhum comunicado publicado.')).toBeOnTheScreen()
  })
})
