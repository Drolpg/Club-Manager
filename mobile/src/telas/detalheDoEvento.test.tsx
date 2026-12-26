import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  APROVADORA,
  apiDeEventos,
  DETALHE_DO_EVENTO,
  detalheDoEvento,
  ID_DO_EVENTO,
  ID_DO_ORCAMENTO,
  rotasDoDetalheDoEvento,
  SAIDAS,
  SOLICITACAO_DO_EVENTO,
  SOLICITACAO_DO_ORCAMENTO,
  solicitacaoDoEvento,
} from '@/test/eventosFalsos'
import { historicoNaTela } from '@/test/historicoNaTela'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { saidaFalsa, SAIDA_ID } from '@/test/saidasELancamentosFalso'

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
}

describe('detalhe do evento (RF-088, RF-090)', () => {
  it('mostra os dados, o proponente, a solicitação com as decisões e o histórico', async () => {
    const comCusto = detalheDoEvento({ envolve_custo: true })
    const falsa = apiDeEventos(['ver_eventos'], rotasDoDetalheDoEvento(comCusto))
    await abrirEvento(falsa)

    expect(await screen.findByRole('header', { name: 'Amistoso contra o Vila' })).toBeOnTheScreen()
    expect(screen.getByText('20/12/2026 às 19:30 · Campo do bairro · Jogo · envolve custo')).toBeOnTheScreen()
    expect(screen.getByText('Jogo de fim de ano')).toBeOnTheScreen()
    expect(screen.getByText('Proposto por Paula Proponente')).toBeOnTheScreen()
    const solicitacao = screen.getByTestId('evento-solicitacao')
    expect(within(solicitacao).getByText('Solicitação do evento')).toBeOnTheScreen()
    expect(await within(solicitacao).findByText('Versão 1: Aprovada por Dora Aprovadora')).toBeOnTheScreen()
    expect(within(solicitacao).getByText('Data disponível')).toBeOnTheScreen()
    const historico = await screen.findByTestId('evento-historico')
    expect(within(historico).getAllByTestId('registro-do-historico')).toHaveLength(2)
    expect(historicoNaTela('evento-historico')).toEqual([
      'Evento publicado, Sistema',
      'Evento proposto, Paula Proponente',
    ])
  })

  it('mostra a realização e os dois cancelamentos como a API devolve', async () => {
    const realizado = detalheDoEvento({
      situacao: 'REALIZADO',
      realizacao: {
        data: '2026-12-19',
        motivo: 'Chuva no dia 20',
        por: APROVADORA,
        em: '2026-12-19T22:00:00-03:00',
      },
    })
    await abrirEvento(apiDeEventos(['ver_eventos'], rotasDoDetalheDoEvento(realizado)))
    expect(await screen.findByText('Realizado em 19/12/2026 por Dora Aprovadora')).toBeOnTheScreen()
    expect(screen.getByText('Motivo: Chuva no dia 20')).toBeOnTheScreen()
  })

  it.each([
    [true, 'Cancelado pelo sistema: A data passou sem aprovação'],
    [false, 'Cancelado por Dora Aprovadora: A data passou sem aprovação'],
  ])('cancelado pelo sistema %s', async (peloSistema, texto) => {
    const cancelado = detalheDoEvento({
      situacao: 'CANCELADO',
      cancelamento: {
        motivo: 'A data passou sem aprovação',
        por: peloSistema ? null : APROVADORA,
        pelo_sistema: peloSistema,
        em: '2026-12-21T00:10:00-03:00',
      },
    })
    await abrirEvento(apiDeEventos(['ver_eventos'], rotasDoDetalheDoEvento(cancelado)))
    expect(await screen.findByText(texto)).toBeOnTheScreen()
  })

  it('sem o detalhe do motor, a solicitação mostra só a situação e o atalho', async () => {
    const falsa = apiDeEventos(['ver_eventos'], {
      ...rotasDoDetalheDoEvento(),
      [SOLICITACAO_DO_EVENTO]: erroDaApi(403, 'PERMISSION_DENIED'),
    })
    await abrirEvento(falsa)

    const solicitacao = await screen.findByTestId('evento-solicitacao')
    expect(within(solicitacao).getByText('Aprovada')).toBeOnTheScreen()
    expect(within(solicitacao).getByRole('button', { name: 'Ver a solicitação' })).toBeOnTheScreen()
    expect(within(solicitacao).queryByText(/^Versão/)).toBeNull()
  })

  it('com orçamento, mostra a solicitação do orçamento e a saída com os valores da API', async () => {
    const comOrcamento = detalheDoEvento({
      envolve_custo: true,
      orcamento: { solicitacao_id: ID_DO_ORCAMENTO, situacao: 'APROVADA' },
    })
    const falsa = apiDeEventos(['ver_eventos'], {
      ...rotasDoDetalheDoEvento(comOrcamento),
      [SOLICITACAO_DO_ORCAMENTO]: () =>
        json(200, solicitacaoDoEvento({ id: ID_DO_ORCAMENTO, tem_valor: true, situacao: 'APROVADA' })),
      [SAIDAS]: () =>
        json(200, {
          itens: [
            saidaFalsa({ situacao: 'AGUARDANDO_ENVIO', valor_aprovado: '400.00', total_enviado: '0.00' }),
          ],
          tem_mais: false,
        }),
      [`GET /api/v1/financeiro/saidas/${SAIDA_ID}/`]: erroDaApi(404, 'NOT_FOUND'),
    })
    await abrirEvento(falsa)

    expect(await screen.findByTestId('evento-orcamento')).toBeOnTheScreen()
    expect(await screen.findByText('Saída: Aguardando envio')).toBeOnTheScreen()
    expect(screen.getByText('Aprovado: R$ 400,00')).toBeOnTheScreen()
    expect(screen.getByText('Enviado: R$ 0,00')).toBeOnTheScreen()
    const saidas = falsa.pedidos.filter((p) => p.rota === SAIDAS)
    expect(saidas.map((p) => p.parametros.get('evento_id'))).toEqual([ID_DO_EVENTO])

    await fireEvent.press(screen.getByRole('button', { name: 'Abrir a saída' }))
    expect(await screen.findByText(/^Não encontrado\. Volte/)).toBeOnTheScreen()
  })

  it('"Ver a solicitação" abre a solicitação do evento', async () => {
    const falsa = apiDeEventos(['ver_eventos'], {
      ...rotasDoDetalheDoEvento(),
      [`GET /api/v1/aprovacoes/solicitacoes/${solicitacaoDoEvento().id}/historico/`]: () => json(200, []),
    })
    await abrirEvento(falsa)

    await fireEvent.press(await screen.findByTestId('evento-solicitacao-ver'))
    expect(await screen.findByText('Conteúdo do evento')).toBeOnTheScreen()
  })

  it('a recusa da API mostra só o texto do código', async () => {
    const recusa = { [DETALHE_DO_EVENTO]: erroDaApi(403, 'PERMISSION_DENIED') }
    await abrirEvento(apiDeEventos(['ver_eventos'], recusa))
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    expect(screen.queryByTestId('detalhe-do-evento')).toBeNull()
  })
})
