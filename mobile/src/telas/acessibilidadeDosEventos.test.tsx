import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { router } from 'expo-router'
import { StyleSheet } from 'react-native'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  apiDeEventos,
  CALENDARIO,
  detalheDoEvento,
  eventoDaLista,
  eventoDoCalendario,
  ID_DO_EVENTO,
  LISTA_DE_EVENTOS,
  paginaDeEventos,
  REFERENCIAS_DO_EVENTO,
  referenciasDoEvento,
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

type Elemento = { props: { style?: unknown; accessibilityLabel?: unknown; accessibilityRole?: unknown } }

function conferirAlvo(elemento: Elemento, minimo = 44) {
  const plano = StyleSheet.flatten(elemento.props.style as never) ?? {}
  expect(plano.minHeight).toBeGreaterThanOrEqual(minimo)
  expect(String(elemento.props.accessibilityLabel ?? '').length).toBeGreaterThan(0)
  expect(typeof elemento.props.accessibilityRole).toBe('string')
}

describe('acessibilidade dos eventos (RNF-21)', () => {
  it('a barra da área quebra em linhas, sem truncar, com alvos de 48 e papel de aba', async () => {
    await abrirApp(apiDeEventos(['ver_eventos', 'propor_evento']))
    await fireEvent.press(await screen.findByRole('button', { name: 'Eventos' }))

    const barra = await screen.findByTestId('eventos-opcoes')
    expect(StyleSheet.flatten(barra.props.style).flexWrap).toBe('wrap')
    for (const aba of within(barra).getAllByRole('tab')) {
      conferirAlvo(aba, 48)
      const rotulo = within(aba).getByText(String(aba.props.accessibilityLabel))
      expect(rotulo.props.numberOfLines).toBeUndefined()
      expect(rotulo.props.allowFontScaling).not.toBe(false)
    }
    conferirAlvo(screen.getByTestId('eventos-propor'))
  })

  it('agenda e lista: itens, troca de mês, filtros e Carregar mais têm alvo, papel e rótulo', async () => {
    await abrirApp(
      apiDeEventos(['ver_eventos'], {
        [CALENDARIO]: () => json(200, [eventoDoCalendario()]),
        [LISTA_DE_EVENTOS]: paginaDeEventos([eventoDaLista()], true),
      }),
    )
    await fireEvent.press(await screen.findByRole('button', { name: 'Eventos' }))
    const item = await screen.findByTestId(`evento-${ID_DO_EVENTO}`)
    conferirAlvo(item)
    expect(String(item.props.accessibilityLabel)).toContain('12/12/2026 às 19:30')
    conferirAlvo(screen.getByTestId('agenda-anterior'))
    conferirAlvo(screen.getByTestId('agenda-proximo'))
    const titulo = screen.getByText('Amistoso contra o Vila')
    expect(titulo.props.numberOfLines).toBeUndefined()

    await fireEvent.press(screen.getByRole('tab', { name: 'Todos os eventos' }))
    conferirAlvo(await screen.findByTestId('eventos-carregar-mais'))
    conferirAlvo(screen.getByTestId('eventos-filtros'))
    await fireEvent.press(screen.getByTestId('eventos-filtros'))
    conferirAlvo(screen.getByTestId('eventos-filtro-situacao-PUBLICADO'))
  })

  it('detalhe e formulários: Voltar, presença, ações, campos e botões têm alvo e rótulo', async () => {
    await abrirApp(
      apiDeEventos(['ver_eventos', 'propor_evento'], {
        ...rotasDoDetalheDoEvento(detalheDoEvento({ acoes: ['responder_presenca', 'editar', 'cancelar'] })),
        [REFERENCIAS_DO_EVENTO]: referenciasDoEvento(),
      }),
    )
    await screen.findByText(/^Olá/)
    await act(async () => router.push(`/evento/${ID_DO_EVENTO}`))
    await screen.findByTestId('detalhe-do-evento')
    conferirAlvo(screen.getByTestId('evento-voltar'))
    conferirAlvo(screen.getByTestId('evento-presenca-vou'))
    conferirAlvo(screen.getByTestId('evento-solicitacao-ver'))
    conferirAlvo(screen.getByTestId('evento-acao-editar'))
    await fireEvent.press(screen.getByTestId('evento-acao-cancelar'))
    conferirAlvo(screen.getByTestId('evento-confirmar-cancelar'))
    conferirAlvo(screen.getByTestId('evento-fechar-cancelar'))
    expect(screen.getByLabelText('Motivo do cancelamento')).toBeOnTheScreen()

    await act(async () => router.push('/evento/novo'))
    const custo = await screen.findByTestId('evento-campo-custo')
    expect(custo.props.accessibilityRole).toBe('switch')
    expect(custo.props.accessibilityLabel).toBe('Envolve custo')
    conferirAlvo(screen.getByTestId('propor-evento-enviar'))
    for (const rotulo of ['Título', 'Descrição (opcional)', 'Data (dd/mm/aaaa)', 'Hora (hh:mm)', 'Local']) {
      expect(screen.getByLabelText(rotulo)).toBeOnTheScreen()
    }
  })
})
