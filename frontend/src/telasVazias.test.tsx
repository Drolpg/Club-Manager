import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { simularApi } from './test/api'
import { COMO_ADMIN, REFERENCIAS_DE_GASTOS, VAZIA } from './test/dados'
import { abrirComEndereco } from './test/navegar'

const FEED_VAZIO = { ...VAZIA, fixados: [] }
const LIMITE = 'limite=20'

/** Tela, filtro no endereço, consulta sem e com filtro, resposta vazia, o que fazer quando não há nada. */
const LISTAS: [string, string, string, string, unknown, string][] = [
  [
    '/solicitacoes',
    'situacao=APROVADA',
    `/aprovacoes/solicitacoes/?${LIMITE}`,
    `/aprovacoes/solicitacoes/?${LIMITE}&situacao=APROVADA`,
    VAZIA,
    'Os pedidos de gasto e os eventos propostos aparecem aqui.',
  ],
  [
    '/lancamentos',
    'tipo=SAIDA',
    '/financeiro/lancamentos/',
    '/financeiro/lancamentos/?tipo=SAIDA',
    VAZIA,
    'As cobranças, as entradas, as saídas e os estornos do clube aparecem aqui.',
  ],
  [
    '/cobrancas',
    'situacao=PAGA',
    `/financeiro/cobrancas/?${LIMITE}`,
    `/financeiro/cobrancas/?situacao=PAGA&${LIMITE}`,
    VAZIA,
    'Crie a primeira nos formulários desta página.',
  ],
  [
    '/minhas-cobrancas',
    'situacao=PAGA',
    `/financeiro/minhas-cobrancas/?${LIMITE}`,
    `/financeiro/minhas-cobrancas/?situacao=PAGA&${LIMITE}`,
    VAZIA,
    'Você não tem nada a pagar. Uma cobrança nova para você aparece aqui.',
  ],
  [
    '/saidas',
    'situacao=LIQUIDADA',
    `/financeiro/saidas/?${LIMITE}`,
    `/financeiro/saidas/?situacao=LIQUIDADA&${LIMITE}`,
    VAZIA,
    'Uma saída nasce de um pedido de gasto aprovado. Para começar, use "Pedir gasto".',
  ],
  [
    '/entradas',
    'situacao=VALIDADA',
    `/financeiro/entradas/?${LIMITE}`,
    `/financeiro/entradas/?situacao=VALIDADA&${LIMITE}`,
    VAZIA,
    'Registre a primeira no formulário desta página.',
  ],
  [
    '/eventos/historico',
    'situacao=RECUSADO',
    `/eventos/?${LIMITE}`,
    `/eventos/?situacao=RECUSADO&${LIMITE}`,
    VAZIA,
    'Os eventos aparecem aqui depois de propostos.',
  ],
  [
    '/documentos',
    'tipo=ATA',
    '/comunicacao/documentos/',
    '/comunicacao/documentos/?tipo=ATA',
    VAZIA,
    'Envie o primeiro no formulário desta página.',
  ],
  [
    '/feed',
    'tipo=PAUTA',
    '/comunicacao/comunicados/',
    '/comunicacao/comunicados/?tipo=PAUTA',
    FEED_VAZIO,
    'Os comunicados da diretoria aparecem aqui.',
  ],
]

/** A API responde vazio à lista, em qualquer ordem dos parâmetros. */
function vazia(consultas: string[], resposta: unknown) {
  const rotas: Record<string, unknown> = {}
  for (const consulta of consultas) {
    const [caminho, parametros = ''] = consulta.split('?')
    const partes = parametros.split('&')
    rotas[`GET ${consulta}`] = resposta
    if (parametros) rotas[`GET ${caminho}?${[...partes].reverse().join('&')}`] = resposta
  }
  return rotas
}

const ROTAS = {
  ...COMO_ADMIN,
  'GET /aprovacoes/tipos/': [],
  'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS,
}

afterEach(() => vi.unstubAllGlobals())

describe('tela vazia', () => {
  it.each(LISTAS)('%s sem filtro diz o que fazer', async (tela, _filtro, sem, com, resposta, orientacao) => {
    simularApi({ ...ROTAS, ...vazia([sem, com], resposta) })
    abrirComEndereco(tela)
    expect(await screen.findByText(orientacao)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Limpar filtros' })).not.toBeInTheDocument()
  })

  it.each(LISTAS)('%s com filtro oferece limpar', async (tela, filtro, sem, com, resposta, orientacao) => {
    simularApi({ ...ROTAS, ...vazia([sem, com], resposta) })
    const endereco = abrirComEndereco(`${tela}?${filtro}`)
    const limpar = await screen.findByRole('button', { name: 'Limpar filtros' })
    expect(screen.queryByText(orientacao)).not.toBeInTheDocument()

    await userEvent.click(limpar)
    await waitFor(() => expect(endereco()).toBe(tela))
    expect(await screen.findByText(orientacao)).toBeInTheDocument()
    // O botão some: o foco não pode cair no nada.
    expect(document.activeElement).not.toBe(document.body)
  })

  it('a busca sem resultado também oferece limpar', async () => {
    const consultas = [`/financeiro/saidas/?${LIMITE}`, `/financeiro/saidas/?busca=bola&${LIMITE}`]
    simularApi({ ...ROTAS, ...vazia(consultas, VAZIA) })
    const endereco = abrirComEndereco('/saidas?busca=bola')
    expect(await screen.findByText('Nada encontrado para “bola”.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }))
    await waitFor(() => expect(endereco()).toBe('/saidas'))
    expect(screen.getByLabelText('Buscar por descrição')).toHaveValue('')
  })

  it('o mês sem eventos diz como ver outros', async () => {
    simularApi({ ...ROTAS, 'GET /eventos/calendario/?mes=2026-11': [] })
    abrirComEndereco('/eventos?mes=2026-11')
    expect(await screen.findByText('Nenhum evento neste mês.')).toBeInTheDocument()
    expect(screen.getByText(/Veja outro mês/)).toBeInTheDocument()
  })
})
