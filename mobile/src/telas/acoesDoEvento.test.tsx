import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import {
  ACOES_DE_EVENTOS,
  apiDeEventos,
  CANCELAR,
  DETALHE_DO_EVENTO,
  detalheDoEvento,
  HISTORICO_DO_EVENTO,
  ID_DO_EVENTO,
  LISTA_DE_EVENTOS,
  REABRIR,
  REALIZAR,
  rotasDoDetalheDoEvento,
  SOLICITACAO_DO_EVENTO,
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

async function abrirEvento(acoes: string[]) {
  await abrirApp(apiDeEventos(['ver_eventos'], rotasDoDetalheDoEvento(detalheDoEvento({ acoes }))))
  await screen.findByText(/^Olá/)
  await act(async () => router.push(`/evento/${ID_DO_EVENTO}`))
  await screen.findByRole('header', { name: 'Amistoso contra o Vila' })
}

function rotulosDasAcoes(): string[] {
  return screen
    .queryAllByRole('button')
    .filter((botao) => String(botao.props.testID ?? '').startsWith('evento-acao-'))
    .map((botao) => String(botao.props.accessibilityLabel))
}

describe('ações do evento (RNF-16)', () => {
  it('os botões são exatamente os do campo acoes, na ordem da API', async () => {
    await abrirEvento([
      'cancelar',
      'responder_presenca',
      'editar',
      'confirmar_realizacao',
      'vincular_orcamento',
    ])

    expect(rotulosDasAcoes()).toEqual([
      'Cancelar evento',
      'Editar evento',
      'Confirmar realização',
      'Abrir orçamento',
    ])
  })

  it('um código desconhecido não ganha botão, e sem ações não há botões', async () => {
    await abrirEvento(['reabrir', 'arquivar'])
    expect(rotulosDasAcoes()).toEqual(['Reabrir evento'])
  })

  it.each([
    [
      'reabrir',
      REABRIR,
      [['evento-campo-justificativa-acao', 'Data liberada']],
      { justificativa: 'Data liberada' },
    ],
    [
      'confirmar_realizacao',
      REALIZAR,
      [
        ['evento-campo-data-realizacao', '19/12/2026'],
        ['evento-campo-motivo-realizacao', 'Antecipado pela chuva'],
      ],
      { data: '2026-12-19', motivo: 'Antecipado pela chuva' },
    ],
    ['confirmar_realizacao', REALIZAR, [], { data: null, motivo: '' }],
    [
      'cancelar',
      CANCELAR,
      [['evento-campo-motivo-cancelamento', 'Campo interditado']],
      { motivo: 'Campo interditado' },
    ],
  ])('%s envia o corpo da API, fecha, mostra o texto e consulta de novo', async (acao, rota, campos, c) => {
    const comAcoes = detalheDoEvento({ acoes: ['reabrir', 'confirmar_realizacao', 'cancelar'] })
    const falsa = apiDeEventos(['ver_eventos'], {
      ...rotasDoDetalheDoEvento(comAcoes),
      [rota]: () => json(200, detalheDoEvento({ acoes: [] })),
    })
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    await act(async () => router.push(`/evento/${ID_DO_EVENTO}`))
    await fireEvent.press(await screen.findByTestId(`evento-acao-${acao}`))
    for (const [testID, texto] of campos as [string, string][]) {
      await fireEvent.changeText(screen.getByTestId(testID), texto)
    }
    const consultas = (r: string) => falsa.pedidos.filter((p) => p.rota === r).length
    const antes = [DETALHE_DO_EVENTO, HISTORICO_DO_EVENTO, SOLICITACAO_DO_EVENTO].map(consultas)

    await fireEvent.press(screen.getByTestId(`evento-confirmar-${acao}`))

    expect(await screen.findByText('Pronto: o evento foi atualizado.')).toBeOnTheScreen()
    expect(falsa.pedidos.filter((p) => p.rota === rota).map((p) => p.corpo)).toEqual([c])
    expect(screen.queryByTestId(`evento-confirmar-${acao}`)).toBeNull()
    await waitFor(() =>
      expect([DETALHE_DO_EVENTO, HISTORICO_DO_EVENTO, SOLICITACAO_DO_EVENTO].map(consultas)).toEqual(
        antes.map((n) => n + 1),
      ),
    )
  })

  it('abre um formulário por vez dentro do detalhe', async () => {
    await abrirEvento(['reabrir', 'cancelar'])

    await fireEvent.press(screen.getByTestId('evento-acao-reabrir'))
    expect(screen.getByTestId('evento-confirmar-reabrir')).toBeOnTheScreen()
    await fireEvent.press(screen.getByTestId('evento-acao-cancelar'))
    expect(screen.queryByTestId('evento-confirmar-reabrir')).toBeNull()
    expect(screen.getByTestId('evento-confirmar-cancelar')).toBeOnTheScreen()
    await fireEvent.press(screen.getByTestId('evento-fechar-cancelar'))
    expect(screen.queryByTestId('evento-confirmar-cancelar')).toBeNull()
  })

  it.each<[string, Responder, string]>([
    [
      '400 vai ao campo',
      erroDaApi(400, 'VALIDATION_ERROR', 'x', { motivo: ['Informe o motivo do cancelamento.'] }),
      'Informe o motivo do cancelamento.',
    ],
    [
      '422 mostra o texto da API',
      erroDaApi(422, 'EVENTO_ENCERRADO', 'O evento já foi realizado ou cancelado e não muda mais.'),
      'O evento já foi realizado ou cancelado e não muda mais.',
    ],
  ])('o %s', async (_caso, resposta, texto) => {
    const falsa = apiDeEventos(['ver_eventos'], {
      ...rotasDoDetalheDoEvento(detalheDoEvento({ acoes: ['cancelar'] })),
      [CANCELAR]: resposta,
    })
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    await act(async () => router.push(`/evento/${ID_DO_EVENTO}`))
    await fireEvent.press(await screen.findByTestId('evento-acao-cancelar'))

    await fireEvent.press(screen.getByTestId('evento-confirmar-cancelar'))

    expect(await screen.findByText(texto)).toBeOnTheScreen()
    expect(screen.getByTestId('evento-confirmar-cancelar')).toBeOnTheScreen()
  })

  it('o 403 reconsulta as ações gerais e, com sucesso, a lista em tela é consultada de novo', async () => {
    let resposta: Responder = erroDaApi(403, 'PERMISSION_DENIED')
    const falsa = apiDeEventos(['ver_eventos'], {
      ...rotasDoDetalheDoEvento(detalheDoEvento({ acoes: ['cancelar'] })),
      [CANCELAR]: (pedido) => resposta(pedido),
    })
    await abrirApp(falsa)
    await fireEvent.press(await screen.findByRole('button', { name: 'Eventos' }))
    await fireEvent.press(await screen.findByRole('tab', { name: 'Todos os eventos' }))
    await screen.findByText('Nenhum evento encontrado.')
    await act(async () => router.push(`/evento/${ID_DO_EVENTO}`))
    await fireEvent.press(await screen.findByTestId('evento-acao-cancelar'))
    const consultas = (r: string) => falsa.pedidos.filter((p) => p.rota === r).length
    const acoesAntes = consultas(ACOES_DE_EVENTOS)

    await fireEvent.press(screen.getByTestId('evento-confirmar-cancelar'))
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(consultas(ACOES_DE_EVENTOS)).toBeGreaterThan(acoesAntes))

    resposta = () => json(200, detalheDoEvento({ acoes: [] }))
    const antes = consultas(LISTA_DE_EVENTOS)
    await fireEvent.changeText(screen.getByTestId('evento-campo-motivo-cancelamento'), 'Chuva')
    await fireEvent.press(screen.getByTestId('evento-confirmar-cancelar'))
    await screen.findByText('Pronto: o evento foi atualizado.')
    await waitFor(() => expect(consultas(LISTA_DE_EVENTOS)).toBe(antes + 1))
  })
})
