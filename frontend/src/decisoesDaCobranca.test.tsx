import { screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { simularApi } from './test/api'
import { COMO_ADMIN, detalheDaCobranca } from './test/dados'
import { abrirComEndereco } from './test/navegar'

const QUANDO = '2026-11-14T10:00:00-03:00'
const DORA = { id: 'u-7', nome: 'Dora Decisora' }
const DECIDIDO = {
  decidido_por: DORA,
  motivo_texto: 'Motivo do catálogo',
  decisao_texto: 'Palavras de quem decidiu.',
  decidido_em: QUANDO,
}
const SEM_DECISAO = { decidido_por: null, motivo_texto: '', decisao_texto: '', decidido_em: null }
const PAGAMENTO = {
  id: 'p-1',
  forma: 'COMPROVANTE',
  data_pagamento: '2026-11-13',
  recebedor: null,
  comprovante_disponivel: false,
  comprovante_nome: '',
  registrado_em: QUANDO,
}
const QUESTIONAMENTO = { id: 'q-1', texto: 'Já paguei.', aberto_em: QUANDO }
const CONVOCACAO = { convocado_em: QUANDO, justificativa_do_devedor: 'Em viagem', justificada_em: QUANDO }

async function abrirSecao(nome: string, extra: Record<string, unknown>) {
  simularApi({
    ...COMO_ADMIN,
    'GET /financeiro/cobrancas/x1/': detalheDaCobranca('x1', extra),
    'GET /financeiro/cobrancas/x1/historico/': [],
  })
  abrirComEndereco('/cobrancas/x1')
  return await screen.findByRole('region', { name: nome })
}

function mostraADecisao(secao: HTMLElement) {
  expect(secao).toHaveTextContent('Dora Decisora')
  expect(secao).toHaveTextContent('Motivo: Motivo do catálogo')
  expect(secao).toHaveTextContent('Palavras de quem decidiu.')
}

afterEach(() => vi.unstubAllGlobals())

describe('motivos e decisões no detalhe da cobrança', () => {
  it('o pagamento rejeitado diz quem rejeitou e por quê', async () => {
    const secao = await abrirSecao('Pagamentos', {
      pagamentos: [{ ...PAGAMENTO, situacao: 'REJEITADO', ...DECIDIDO }],
    })
    mostraADecisao(secao)
  })

  it('o pagamento sem decisão não mostra motivo', async () => {
    const secao = await abrirSecao('Pagamentos', {
      pagamentos: [{ ...PAGAMENTO, situacao: 'EM_VALIDACAO', ...SEM_DECISAO }],
    })
    expect(secao).not.toHaveTextContent(/Motivo|Decidido/)
  })

  it('o questionamento aberto aparece em português', async () => {
    const secao = await abrirSecao('Questionamentos', {
      questionamentos: [{ ...QUESTIONAMENTO, situacao: 'ABERTO', decisao: null, ...SEM_DECISAO }],
    })
    expect(within(secao).getByText('Aberto')).toBeInTheDocument()
    expect(secao).not.toHaveTextContent('ABERTO')
  })

  it.each([
    ['MANTER', 'Manter cobrança'],
    ['ISENTAR', 'Isentar cobrança'],
    ['CANCELAR', 'Cancelar cobrança'],
  ])('o questionamento decidido (%s) diz a decisão', async (decisao, rotulo) => {
    const secao = await abrirSecao('Questionamentos', {
      questionamentos: [{ ...QUESTIONAMENTO, situacao: 'DECIDIDO', decisao, ...DECIDIDO }],
    })
    expect(within(secao).getByText(`Decidido: ${rotulo}`)).toBeInTheDocument()
    expect(secao).not.toHaveTextContent(decisao)
    mostraADecisao(secao)
  })

  it.each([
    ['PERDOAR', 'Dívida perdoada'],
    ['RENEGOCIAR', 'Dívida renegociada'],
    ['MANTER', 'Dívida mantida'],
  ])('a convocação decidida (%s) diz a decisão', async (decisao, rotulo) => {
    const secao = await abrirSecao('Convocação', { convocacao: { ...CONVOCACAO, decisao, ...DECIDIDO } })
    expect(within(secao).getByText(rotulo)).toBeInTheDocument()
    mostraADecisao(secao)
  })

  it.each([
    [1, 'em 1 parcela'],
    [3, 'em 3 parcelas'],
  ])('a renegociação em %i', async (quantidade_parcelas, texto) => {
    const secao = await abrirSecao('Renegociação', {
      renegociacao: {
        id: 'r-1',
        valor_acordado: '90.00',
        quantidade_parcelas,
        criada_em: QUANDO,
        ...DECIDIDO,
      },
    })
    expect(within(secao).getByText(/Valor acordado/).textContent).toMatch(new RegExp(`${texto}$`))
    mostraADecisao(secao)
  })

  it('a isenção diz quem isentou e a justificativa', async () => {
    const secao = await abrirSecao('Isenção', {
      situacao: 'ISENTA',
      isencao: { por: DORA, justificativa: 'Serviço prestado ao clube.' },
    })
    expect(secao).toHaveTextContent('Dora Decisora')
    expect(secao).toHaveTextContent('Justificativa: Serviço prestado ao clube.')
  })

  it.each([
    ['Cancelamento', 'cancelamento'],
    ['Perdão', 'perdao'],
  ])('%s diz quem decidiu, o motivo e o texto', async (nome, campo) => {
    const secao = await abrirSecao(nome, {
      [campo]: { por: DORA, motivo_texto: 'Motivo do catálogo', texto: 'Palavras de quem decidiu.' },
    })
    mostraADecisao(secao)
  })

  it('sem nada decidido, as seções não aparecem', async () => {
    await abrirSecao('Histórico', {})
    for (const nome of ['Isenção', 'Cancelamento', 'Perdão', 'Renegociação', 'Convocação']) {
      expect(screen.queryByRole('region', { name: nome })).not.toBeInTheDocument()
    }
  })
})
