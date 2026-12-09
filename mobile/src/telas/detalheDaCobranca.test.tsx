import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  arquivosEnvioEstado,
  clipboardFalso,
  limparComprovantesFalsos,
} from '@/test/comprovantesFalsos'
import {
  apiFinanceiroFalsa,
  detalheDaCobranca,
  itemDeCobranca,
  PESSOA_BRUNO,
  PESSOA_CARLA,
  registroDoHistorico,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('expo-clipboard', () => jest.requireActual('@/test/comprovantesFalsos').clipboardFalso)
jest.mock(
  'expo-file-system',
  () => jest.requireActual('@/test/comprovantesFalsos').sistemaDeArquivosComEnviosFalso,
)

const ID = '0190e000-0000-7000-8000-000000000099'
const DETALHE = `GET /api/v1/financeiro/cobrancas/${ID}/`
const HISTORICO = `GET /api/v1/financeiro/cobrancas/${ID}/historico/`
const RECIBO = `GET /api/v1/financeiro/cobrancas/${ID}/recibo/`

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrirDetalhe(extras: Record<string, Responder> = {}) {
  const item = itemDeCobranca({ id: ID })
  const falsa = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      'GET /api/v1/financeiro/minhas-cobrancas/': () => json(200, { itens: [item], tem_mais: false }),
      [DETALHE]: () => json(200, detalheDaCobranca({ id: ID })),
      [HISTORICO]: () => json(200, []),
      ...extras,
    }),
  )
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
  await fireEvent.press(await screen.findByTestId(`cobranca-${ID}`))
  return falsa
}

describe('detalhe da cobrança, Pix, recibo e comprovante', () => {
  it(
    'mostra todas as seções quando preenchidas, os 16 códigos do histórico, Sistema e texto com HTML',
    async () => {
    const todosCodigos = [
      'COBRANCA_CRIADA',
      'COBRANCA_PAGAMENTO_REGISTRADO',
      'COBRANCA_PAGAMENTO_VALIDADO',
      'COBRANCA_PAGAMENTO_REJEITADO',
      'COBRANCA_ATRASADA',
      'COBRANCA_QUESTIONADA',
      'COBRANCA_QUESTIONAMENTO_DECIDIDO',
      'COBRANCA_ISENTA',
      'COBRANCA_CANCELADA',
      'COBRANCA_DEVEDOR_CONVOCADO',
      'COBRANCA_DIVIDA_JUSTIFICADA',
      'COBRANCA_PERDOADA',
      'COBRANCA_RENEGOCIADA',
      'COBRANCA_DIVIDA_MANTIDA',
      'COBRANCA_GERADA_RECORRENCIA',
      'COBRANCA_ESTORNADA',
      'ACAO_NOVA_FUTURA',
    ]
    const falsa = await abrirDetalhe({
      [DETALHE]: () =>
        json(
          200,
          detalheDaCobranca({
            id: ID,
            descricao: '<b>Mensalidade</b> <script>alert(1)</script>',
            valor: '1500.00',
            vencimento: '2026-12-09',
            situacao: 'ATRASADA',
            acoes: ['questionar', 'registrar_pagamento', 'acao_inexistente'],
            pagamentos: [
              {
                id: '0190f000-0000-7000-8000-000000000001',
                forma: 'COMPROVANTE',
                data_pagamento: '2026-12-05',
                recebedor: null,
                comprovante_disponivel: true,
                comprovante_nome: 'recibo.pdf',
                situacao: 'EM_VALIDACAO',
                decidido_por: null,
                motivo_texto: '',
                decisao_texto: '',
                registrado_em: '2026-12-05T10:00:00Z',
                decidido_em: null,
              },
              {
                id: '0190f000-0000-7000-8000-000000000002',
                forma: 'EM_MAO',
                data_pagamento: '2026-12-06',
                recebedor: PESSOA_BRUNO,
                comprovante_disponivel: false,
                comprovante_nome: '',
                situacao: 'REJEITADO',
                decidido_por: PESSOA_CARLA,
                motivo_texto: 'Valor incorreto',
                decisao_texto: '',
                registrado_em: '2026-12-06T10:00:00Z',
                decidido_em: '2026-12-06T11:00:00Z',
              },
            ],
            questionamentos: [
              {
                id: '0190f100-0000-7000-8000-000000000001',
                texto: 'Já paguei antes',
                situacao: 'DECIDIDO',
                decisao: 'MANTER',
                decidido_por: PESSOA_BRUNO,
                motivo_texto: 'Sem comprovante válido',
                decisao_texto: 'Conferir extrato',
                aberto_em: '2026-12-02T10:00:00Z',
                decidido_em: '2026-12-03T10:00:00Z',
              },
            ],
            convocacao: {
              convocado_em: '2026-12-04T10:00:00Z',
              justificativa_do_devedor: 'Aguardando salário',
              justificada_em: '2026-12-05T10:00:00Z',
              decisao: null,
              decidido_por: null,
              motivo_texto: '',
              decisao_texto: '',
              decidido_em: null,
            },
            renegociacao: {
              id: '0190f200-0000-7000-8000-000000000001',
              valor_acordado: '1200.00',
              quantidade_parcelas: 3,
              decidido_por: PESSOA_BRUNO,
              motivo_texto: 'Acordo de parcelamento',
              decisao_texto: '',
              criada_em: '2026-12-07T10:00:00Z',
            },
            isencao: { por: PESSOA_CARLA, justificativa: 'Atleta bolsista' },
            cancelamento: { por: PESSOA_BRUNO, motivo_texto: 'Duplicidade', texto: 'Emitida duas vezes' },
            perdao: { por: PESSOA_CARLA, motivo_texto: 'Decisão diretoria', texto: '' },
            estorno: {
              id: '0190f300-0000-7000-8000-000000000001',
              valor: '1500.00',
              motivo_texto: 'Lançamento indevido',
              justificativa: 'Estornado após auditoria',
              registrado_por: PESSOA_BRUNO,
              registrado_em: '2026-12-08T10:00:00Z',
            },
          }),
        ),
      [HISTORICO]: () =>
        json(
          200,
          todosCodigos.map((acao, indice) =>
            registroDoHistorico({
              acao,
              ator: indice === 0 ? null : PESSOA_BRUNO,
              criado_em: `2026-12-01T10:${String(indice).padStart(2, '0')}:00Z`,
            }),
          ),
        ),
    })

    expect(
      await screen.findByRole('header', { name: '<b>Mensalidade</b> <script>alert(1)</script>' }),
    ).toBeOnTheScreen()
    expect(screen.getByText('Devedor: Ana Diretora')).toBeOnTheScreen()
    expect(screen.getAllByText('R$\u00a01.500,00').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('09/12/2026')).toBeOnTheScreen()

    // Pagamentos e botões de comprovante
    expect(screen.getByText('Comprovante em 05/12/2026 — Em validação')).toBeOnTheScreen()
    expect(
      screen.getByText('Em mão em 06/12/2026 — Rejeitado (Recebedor: Bruno Tesoureiro)'),
    ).toBeOnTheScreen()
    expect(screen.getAllByRole('button', { name: 'Abrir comprovante' })).toHaveLength(1)

    // Blocos condicionais
    expect(screen.getByText('Já paguei antes')).toBeOnTheScreen()
    expect(screen.getByText('Justificativa: Aguardando salário')).toBeOnTheScreen()
    expect(screen.getByText('Valor acordado: R$\u00a01.200,00 em 3 parcela(s)')).toBeOnTheScreen()
    expect(screen.getByText('Atleta bolsista')).toBeOnTheScreen()
    expect(screen.getByText('Motivo: Duplicidade')).toBeOnTheScreen()
    expect(screen.getByText('Motivo: Decisão diretoria')).toBeOnTheScreen()
    expect(screen.getByText('Estornado após auditoria')).toBeOnTheScreen()

    // Histórico com "Sistema", os 16 rótulos e fallback de código desconhecido
    expect(await screen.findByText('Cobrança criada — Sistema')).toBeOnTheScreen()
    expect(screen.getByText('Cobrança gerada pela recorrência — Bruno Tesoureiro')).toBeOnTheScreen()
    expect(screen.getByText('Cobrança estornada — Bruno Tesoureiro')).toBeOnTheScreen()
    expect(screen.getByText('ACAO_NOVA_FUTURA — Bruno Tesoureiro')).toBeOnTheScreen()

    // Ações exatamente na ordem da API, ignorando ação desconhecida
    const secaoAcoes = screen.getByTestId('acoes-da-cobranca')
    const botoesAcoes = within(secaoAcoes).getAllByRole('button')
    expect(botoesAcoes.map((b) => b.props.accessibilityLabel)).toEqual([
      'Questionar',
      'Registrar pagamento',
    ])

    // Puxar para atualizar refaz detalhe e histórico
    const antesDet = falsa.pedidos.filter((p) => p.rota === DETALHE).length
    const antesHist = falsa.pedidos.filter((p) => p.rota === HISTORICO).length
    const scroll = screen.getByTestId('detalhe-da-cobranca')
    await act(async () => {
      scroll.props.refreshControl.props.onRefresh()
    })
    await waitFor(() => {
      expect(falsa.pedidos.filter((p) => p.rota === DETALHE).length).toBeGreaterThan(antesDet)
      expect(falsa.pedidos.filter((p) => p.rota === HISTORICO).length).toBeGreaterThan(antesHist)
    })
  })

  it(
    'mostra Pix só com registrar_pagamento e copia com isSensitive sem ler a área de transferência',
    async () => {
    const detalhe = detalheDaCobranca({ id: ID, acoes: ['registrar_pagamento'] })
    await abrirDetalhe({ [DETALHE]: () => json(200, detalhe) })

    expect(await screen.findByText('Chave pix@clube.example — Clube Exemplo (Curitiba)')).toBeOnTheScreen()
    expect(screen.getByRole('image', { name: 'QR Code Pix' })).toBeOnTheScreen()
    expect(screen.getByText(detalhe.pix_copia_e_cola)).toBeOnTheScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Copiar código Pix' }))
    expect(await screen.findByText('Código Pix copiado.')).toBeOnTheScreen()
    expect(clipboardFalso.gravacoes).toEqual([
      { texto: detalhe.pix_copia_e_cola, opcoes: { android: { isSensitive: true } } },
    ])
    expect(clipboardFalso.leituras).toBe(0)
  })

  it(
    'esconde Pix sem registrar_pagamento e abre recibo e comprovante no visualizador do sistema',
    async () => {
    const pagId = '0190f000-0000-7000-8000-000000000011'
    const rotaComp = `GET /api/v1/financeiro/cobrancas/${ID}/pagamentos/${pagId}/comprovante/`
    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46])
    const falsa = await abrirDetalhe({
      [DETALHE]: () =>
        json(
          200,
          detalheDaCobranca({
            id: ID,
            situacao: 'PAGA',
            acoes: [],
            pagamentos: [
              {
                id: pagId,
                forma: 'COMPROVANTE',
                data_pagamento: '2026-12-05',
                recebedor: null,
                comprovante_disponivel: true,
                comprovante_nome: 'comp.pdf',
                situacao: 'VALIDADO',
                decidido_por: PESSOA_BRUNO,
                motivo_texto: 'Conferido',
                decisao_texto: '',
                registrado_em: '2026-12-05T10:00:00Z',
                decidido_em: '2026-12-05T12:00:00Z',
              },
            ],
          }),
        ),
      [RECIBO]: () => new Response(pdfBytes, { status: 200, headers: { 'Content-Type': 'application/pdf' } }),
      [rotaComp]: () =>
        new Response(pdfBytes, { status: 200, headers: { 'Content-Type': 'application/pdf' } }),
    })

    expect(await screen.findByRole('button', { name: 'Baixar recibo (PDF)' })).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Copiar código Pix' })).toBeNull()
    expect(screen.queryByTestId('acoes-da-cobranca')).toBeNull()

    await fireEvent.press(screen.getByRole('button', { name: 'Baixar recibo (PDF)' }))
    await waitFor(() => expect(arquivosEnvioEstado.visualizados).toHaveLength(1))
    expect(falsa.pedidos.find((p) => p.rota === RECIBO)?.autorizacao).toBe('Bearer cma_guardado')

    await fireEvent.press(screen.getByRole('button', { name: 'Abrir comprovante' }))
    await waitFor(() => expect(arquivosEnvioEstado.visualizados).toHaveLength(2))
    expect(falsa.pedidos.find((p) => p.rota === rotaComp)?.autorizacao).toBe('Bearer cma_guardado')
  })

  it.each([
    [404, 'NOT_FOUND', 'Não encontrado.'],
    [403, 'PERMISSION_DENIED', 'Você não tem permissão para fazer isso.'],
  ])('em erro %i (%s) mostra título Cobrança e a mensagem sem o restante da tela', async (st, cod, txt) => {
    await abrirDetalhe({ [DETALHE]: erroDaApi(st, cod) })

    expect(await screen.findByText(txt)).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'Cobrança' })).toBeOnTheScreen()
    expect(screen.queryByTestId('detalhe-da-cobranca')).toBeNull()
  })

  it('exibe o histórico do mais recente para o mais antigo, desempatando na ordem reversa', async () => {
    await abrirDetalhe({
      [HISTORICO]: () =>
        json(200, [
          registroDoHistorico({
            acao: 'COBRANCA_CRIADA',
            ator: null,
            criado_em: '2026-12-01T10:00:00Z',
          }),
          registroDoHistorico({
            acao: 'COBRANCA_ATRASADA',
            ator: null,
            criado_em: '2026-12-05T14:00:00Z',
          }),
          registroDoHistorico({
            acao: 'COBRANCA_PAGAMENTO_REGISTRADO',
            ator: PESSOA_BRUNO,
            criado_em: '2026-12-05T14:00:00Z',
          }),
          registroDoHistorico({
            acao: 'COBRANCA_PAGAMENTO_VALIDADO',
            ator: PESSOA_CARLA,
            criado_em: '2026-12-09T16:11:00Z',
          }),
        ]),
    })

    await screen.findByText('Pagamento validado — Carla Secretaria')
    const secao = screen.getByTestId('historico-da-cobranca')
    const textos = within(secao)
      .getAllByText(/—/)
      .map((item) => String(item.props.children))

    expect(textos).toEqual([
      'Pagamento validado — Carla Secretaria',
      'Pagamento registrado — Bruno Tesoureiro',
      'Cobrança atrasada — Sistema',
      'Cobrança criada — Sistema',
    ])
  })
})
