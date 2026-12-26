import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { arquivosEnvioEstado, limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import {
  apiFinanceiroFalsa,
  PESSOA_BRUNO,
  PESSOA_CARLA,
  registroDoHistorico,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { historicoNaTela } from '@/test/historicoNaTela'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  complementoFalso,
  detalheDaSaidaFalso,
  devolucaoFalsa,
  envioFalso,
  prestacaoFalsa,
  rotasDoDetalheDaSaida,
  SAIDA_ID,
  SOLICITACAO_DA_SAIDA,
  type DetalheDaSaidaFalso,
} from '@/test/saidasELancamentosFalso'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock(
  'expo-file-system',
  () => jest.requireActual('@/test/comprovantesFalsos').sistemaDeArquivosComEnviosFalso,
)

const BASE = `/api/v1/financeiro/saidas/${SAIDA_ID}`
const HISTORICO = `GET ${BASE}/historico/`
const PDF = () =>
  new Response(new Uint8Array([37, 80, 68, 70]).buffer, { headers: { 'Content-Type': 'application/pdf' } })

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrirDetalhe(saida: DetalheDaSaidaFalso, extras: Record<string, Responder> = {}) {
  const falsa = apiFinanceiroFalsa(rotasBaseFinanceiro({ ...rotasDoDetalheDaSaida(saida), ...extras }))
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(`/saida/${SAIDA_ID}`))
  return falsa
}

describe('detalhe da saída (RF-165)', () => {
  it('mostra o título, a situação, o atraso e os seis valores da API, com — sem total gasto', async () => {
    await abrirDetalhe(
      detalheDaSaidaFalso({
        situacao: 'RECURSO_ENVIADO',
        em_atraso: true,
        total_enviado: '300.00',
        total_devolvido_validado: '10.00',
        total_devolvido_pendente: '20.00',
        valor_nao_reembolsado: '0.00',
      }),
    )

    expect(await screen.findByRole('header', { name: 'Fretamento do ônibus' })).toBeOnTheScreen()
    const detalhe = screen.getByTestId('detalhe-da-saida')
    expect(within(detalhe).getByText('Recurso enviado')).toBeOnTheScreen()
    expect(within(detalhe).getByText('Em atraso')).toBeOnTheScreen()
    expect(within(detalhe).getByText('Ana Diretora')).toBeOnTheScreen()
    expect(within(detalhe).getByText('Transporte')).toBeOnTheScreen()
    expect(within(detalhe).getByText('Futebol')).toBeOnTheScreen()

    const valores = screen.getByTestId('valores-da-saida')
    expect(within(valores).getByText('Valor aprovado total')).toBeOnTheScreen()
    expect(within(valores).getAllByText('R$ 300,00')).toHaveLength(2)
    expect(within(valores).getByText('Total gasto informado')).toBeOnTheScreen()
    expect(within(valores).getByText('—')).toBeOnTheScreen()
    expect(within(valores).getByText('R$ 10,00')).toBeOnTheScreen()
    expect(within(valores).getByText('R$ 20,00')).toBeOnTheScreen()
    expect(within(valores).getByText('R$ 0,00')).toBeOnTheScreen()
    expect(within(detalhe).getByText('Ida e volta')).toBeOnTheScreen()
  })

  it('mostra as seções vazias e não tem botão de cancelar', async () => {
    await abrirDetalhe(detalheDaSaidaFalso())

    expect(await screen.findByText('Nenhum envio registrado.')).toBeOnTheScreen()
    expect(screen.getByText('Nenhuma prestação registrada.')).toBeOnTheScreen()
    expect(screen.queryByTestId('devolucoes-da-saida')).toBeNull()
    expect(screen.queryByTestId('complementos-da-saida')).toBeNull()
    expect(screen.queryByTestId('liquidacao-da-saida')).toBeNull()
    expect(screen.queryByTestId('estorno-da-saida')).toBeNull()
    expect(screen.queryByTestId('acoes-da-saida')).toBeNull()
    expect(screen.queryByRole('button', { name: /^Cancelar/ })).toBeNull()
  })

  it('mostra envios, prestações, devoluções, complementos, liquidação e estorno como vieram', async () => {
    await abrirDetalhe(
      detalheDaSaidaFalso({
        situacao: 'ESTORNADA',
        envios: [
          envioFalso(),
          envioFalso({
            id: '0190d000-0000-7000-8000-000000000012',
            valor: '30.00',
            complemento_id: '0190d000-0000-7000-8000-000000000041',
            comprovante_disponivel: false,
          }),
        ],
        prestacoes: [
          prestacaoFalsa({
            situacao: 'DEVOLVIDA',
            motivo_devolucao_texto: 'Valor divergente',
            texto_devolucao: 'Conferir a nota',
            devolvida_por: PESSOA_CARLA,
            devolvida_em: '2026-11-22T12:00:00Z',
          }),
        ],
        devolucoes: [devolucaoFalsa()],
        complementos: [complementoFalso()],
        liquidada_por: PESSOA_CARLA,
        liquidada_em: '2026-11-26T09:00:00Z',
        liquidacao_justificativa: 'Sem reembolso',
        estorno: {
          id: '0190d000-0000-7000-8000-000000000061',
          valor: '300.00',
          motivo_texto: 'Lançado em duplicidade',
          justificativa: 'Pago duas vezes.',
          registrado_por: PESSOA_BRUNO,
          registrado_em: '2026-11-27T09:00:00Z',
        },
      }),
    )

    const envios = await screen.findByTestId('envios-da-saida')
    expect(within(envios).getByText('R$ 30,00')).toBeOnTheScreen()
    expect(within(envios).getByText('Complemento')).toBeOnTheScreen()
    expect(within(envios).getAllByText(/^Bruno/)).toHaveLength(2)
    const abrirEnvio = within(envios).getByRole('button', { name: 'Abrir comprovante do envio (ted.pdf)' })
    expect(abrirEnvio).toBeOnTheScreen()
    expect(within(envios).getAllByRole('button')).toHaveLength(1)

    const prestacoes = screen.getByTestId('prestacoes-da-saida')
    expect(within(prestacoes).getByText('R$ 250,00')).toBeOnTheScreen()
    expect(within(prestacoes).getByText('Devolvida')).toBeOnTheScreen()
    expect(within(prestacoes).getByText('Devolvida: Valor divergente')).toBeOnTheScreen()
    expect(within(prestacoes).getByText('Conferir a nota')).toBeOnTheScreen()

    const devolucoes = screen.getByTestId('devolucoes-da-saida')
    expect(within(devolucoes).getByText('R$ 50,00')).toBeOnTheScreen()
    expect(within(devolucoes).getByText('23/11/2026')).toBeOnTheScreen()
    expect(within(devolucoes).getByText('Em validação')).toBeOnTheScreen()

    const complementos = screen.getByTestId('complementos-da-saida')
    expect(within(complementos).getByText('Aprovado')).toBeOnTheScreen()

    const liquidacao = screen.getByTestId('liquidacao-da-saida')
    expect(within(liquidacao).getByText(/^Carla/)).toBeOnTheScreen()
    expect(within(liquidacao).getByText('Sem reembolso')).toBeOnTheScreen()

    const estorno = screen.getByTestId('estorno-da-saida')
    expect(within(estorno).getByText('Lançado em duplicidade')).toBeOnTheScreen()
    expect(within(estorno).getByText('Pago duas vezes.')).toBeOnTheScreen()
  })

  it('abre os comprovantes pela rota autenticada no cache privado', async () => {
    const envio = envioFalso()
    const prestacao = prestacaoFalsa()
    const falsa = await abrirDetalhe(detalheDaSaidaFalso({ envios: [envio], prestacoes: [prestacao] }), {
      [`GET ${BASE}/envios/${envio.id}/comprovante/`]: PDF,
      [`GET ${BASE}/prestacoes/${prestacao.id}/comprovante/`]: PDF,
    })

    await fireEvent.press(await screen.findByRole('button', { name: 'Abrir comprovante do envio (ted.pdf)' }))
    await waitFor(() => expect(arquivosEnvioEstado.visualizados).toHaveLength(1))
    await fireEvent.press(screen.getByRole('button', { name: 'Abrir comprovante da prestação (nota.pdf)' }))
    await waitFor(() => expect(arquivosEnvioEstado.visualizados).toHaveLength(2))
    for (const caminho of arquivosEnvioEstado.visualizados) {
      expect(caminho).toMatch(/^file:\/\/\/cache\/anexos\//)
    }
    const downloads = falsa.pedidos.filter((p) => p.rota.endsWith('/comprovante/'))
    expect(downloads.map((p) => p.autorizacao)).toEqual(['Bearer cma_guardado', 'Bearer cma_guardado'])
  })

  it('sem comprovante disponível, nenhum botão de abrir', async () => {
    await abrirDetalhe(
      detalheDaSaidaFalso({
        envios: [envioFalso({ comprovante_disponivel: false })],
        prestacoes: [prestacaoFalsa({ comprovante_disponivel: false })],
        cotacao: { id: '0190d000-0000-7000-8000-000000000071', nome: 'orcamento.pdf', disponivel: false },
      }),
    )

    await screen.findByTestId('envios-da-saida')
    expect(screen.queryByRole('button', { name: /^Abrir comprovante/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Abrir cotação/ })).toBeNull()
  })

  it('abre a cotação quando a API diz que está disponível', async () => {
    const cotacao = { id: '0190d000-0000-7000-8000-000000000071', nome: 'orcamento.pdf', disponivel: true }
    await abrirDetalhe(detalheDaSaidaFalso({ cotacao }), {
      [`GET /api/v1/financeiro/cotacoes/${cotacao.id}/`]: PDF,
    })

    await fireEvent.press(await screen.findByRole('button', { name: 'Abrir cotação (orcamento.pdf)' }))
    await waitFor(() => expect(arquivosEnvioEstado.visualizados).toHaveLength(1))
  })

  it('Ver solicitação, Ver solicitação do complemento e Abrir devolução levam às telas do A5', async () => {
    const complemento = complementoFalso()
    const devolucao = devolucaoFalsa()
    const falsa = await abrirDetalhe(
      detalheDaSaidaFalso({ complementos: [complemento], devolucoes: [devolucao] }),
    )

    await fireEvent.press(await screen.findByRole('button', { name: 'Ver solicitação' }))
    await waitFor(() =>
      expect(
        falsa.pedidos.some((p) => p.rota === `GET /api/v1/aprovacoes/solicitacoes/${SOLICITACAO_DA_SAIDA}/`),
      ).toBe(true),
    )
    await act(async () => router.back())

    await fireEvent.press(await screen.findByRole('button', { name: 'Ver solicitação do complemento' }))
    await waitFor(() =>
      expect(
        falsa.pedidos.some(
          (p) => p.rota === `GET /api/v1/aprovacoes/solicitacoes/${complemento.solicitacao_id}/`,
        ),
      ).toBe(true),
    )
    await act(async () => router.back())

    await fireEvent.press(await screen.findByRole('button', { name: 'Abrir devolução' }))
    await waitFor(() =>
      expect(falsa.pedidos.some((p) => p.rota === `GET /api/v1/financeiro/entradas/${devolucao.id}/`)).toBe(
        true,
      ),
    )
  })

  it('mostra o histórico do mais recente para o mais antigo, com Sistema para ator nulo', async () => {
    await abrirDetalhe(detalheDaSaidaFalso(), {
      [HISTORICO]: () =>
        json(200, [
          registroDoHistorico({
            acao: 'SAIDA_ABERTA',
            ator: PESSOA_CARLA,
            criado_em: '2026-11-20T10:00:00Z',
          }),
          registroDoHistorico({
            acao: 'RECURSO_ENVIADO',
            ator: PESSOA_BRUNO,
            criado_em: '2026-11-21T09:00:00Z',
          }),
          registroDoHistorico({
            acao: 'PRESTACAO_ATRASADA_NOTIFICADA',
            ator: null,
            criado_em: '2026-11-28T08:00:00Z',
          }),
        ]),
    })

    await screen.findByTestId('historico-da-saida')
    expect(historicoNaTela('historico-da-saida')).toEqual([
      'Prestação atrasada notificada, Sistema',
      `Recurso enviado, ${PESSOA_BRUNO.nome}`,
      `Saída aberta, ${PESSOA_CARLA.nome}`,
    ])
  })

  it.each([
    [403, 'PERMISSION_DENIED', 'Você não tem permissão para fazer isso.'],
    [404, 'NOT_FOUND', 'Não encontrado. Volte e abra o item pela lista, ou confira o link.'],
  ])('com %s mostra só o texto do código', async (status, codigo, texto) => {
    await abrirDetalhe(detalheDaSaidaFalso(), { [`GET ${BASE}/`]: erroDaApi(status, codigo) })

    expect(await screen.findByText(texto)).toBeOnTheScreen()
    expect(screen.queryByTestId('detalhe-da-saida')).toBeNull()
  })
})
