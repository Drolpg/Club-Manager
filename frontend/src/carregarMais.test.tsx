import { act, screen, waitFor } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir } from './test/abrir'
import { erro, simularApi } from './test/api'
import { AGORA, BIA, COMO_ADMIN, REFERENCIAS_DE_GASTOS, VAZIA, cobranca, saida } from './test/dados'
import { segurar } from './test/segurar'

// RF-104: cada linha de dinheiro aparece uma vez, e só as do filtro que está na tela.

function lancamento(id: string) {
  return {
    tipo: 'COBRANCA',
    id,
    subtipo: null,
    data_referencia: '2026-11-10',
    descricao: `Mensalidade ${id}`,
    categoria: { id: 'cat-1', nome: 'Mensalidade' },
    contraparte: 'Bia Diretora',
    valor: '100.00',
    valor_realizado: null,
    estado: 'EM_ABERTO',
    situacao: 'ABERTA',
    realizado_em: null,
    original: null,
  }
}

function estorno(id: string) {
  return {
    id,
    alvo_tipo: 'SAIDA',
    alvo_id: 's-9',
    valor: '90.00',
    motivo_id: 'm-1',
    motivo_texto: 'Duplicado',
    justificativa: `Mensalidade ${id}`,
    registrado_por: BIA,
    registrado_em: AGORA,
  }
}

const DAS_SAIDAS = {
  'GET /financeiro/caixa/': {
    total_entradas_validadas: '0.00',
    total_saidas_liquidadas: '0.00',
    total_comprometido: '0.00',
  },
  'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS,
}

const pagina = (item: unknown, tem_mais: boolean) => ({ itens: [item], tem_mais })

interface Caso {
  nome: string
  caminho: string
  rotas: Record<string, unknown>
  lista: string
  seguinte: string
  filtrada: string
  botao?: string
  item: (id: string) => unknown
  filtrar: (user: UserEvent) => Promise<void>
}

const CASOS: Caso[] = [
  {
    nome: 'cobranças',
    caminho: '/cobrancas',
    rotas: {
      'GET /financeiro/categorias/?natureza=ENTRADA': [],
      'GET /financeiro/chaves-pix/': [],
      'GET /financeiro/pessoas/?finalidade=devedor': [],
    },
    lista: 'GET /financeiro/cobrancas/?limite=20',
    seguinte: 'GET /financeiro/cobrancas/?antes=x1&limite=20',
    filtrada: 'GET /financeiro/cobrancas/?situacao=PAGA&limite=20',
    item: (id) => cobranca(id),
    filtrar: async (user) => user.selectOptions(screen.getByLabelText('Situação'), 'PAGA'),
  },
  {
    nome: 'lançamentos',
    caminho: '/lancamentos',
    rotas: { 'GET /financeiro/categorias/?todas=1': [] },
    lista: 'GET /financeiro/lancamentos/',
    seguinte: 'GET /financeiro/lancamentos/?antes=COBRANCA%3Ax1',
    filtrada: 'GET /financeiro/lancamentos/?tipo=COBRANCA',
    item: lancamento,
    filtrar: async (user) => {
      await user.selectOptions(screen.getByLabelText('Tipo'), 'COBRANCA')
      await user.click(screen.getByRole('button', { name: 'Filtrar' }))
    },
  },
  {
    nome: 'saídas',
    caminho: '/saidas',
    rotas: { ...DAS_SAIDAS, 'GET /financeiro/estornos/?limite=20': VAZIA },
    lista: 'GET /financeiro/saidas/?limite=20',
    seguinte: 'GET /financeiro/saidas/?antes=x1&limite=20',
    filtrada: 'GET /financeiro/saidas/?pendentes_envio=1&limite=20',
    item: (id) => saida(id, { descricao: `Mensalidade ${id}` }),
    filtrar: async (user) => user.click(screen.getByRole('button', { name: 'Aguardando envio' })),
  },
  {
    nome: 'estornos',
    caminho: '/saidas',
    rotas: { ...DAS_SAIDAS, 'GET /financeiro/saidas/?limite=20': VAZIA },
    lista: 'GET /financeiro/estornos/?limite=20',
    seguinte: 'GET /financeiro/estornos/?antes=x1&limite=20',
    filtrada: 'GET /financeiro/estornos/?alvo_tipo=ENTRADA&limite=20',
    item: estorno,
    botao: 'Carregar mais estornos',
    filtrar: async (user) => user.selectOptions(screen.getByLabelText('Alvo do estorno'), 'ENTRADA'),
  },
]

function rotasDe(caso: Caso) {
  return {
    ...COMO_ADMIN,
    ...caso.rotas,
    [caso.lista]: pagina(caso.item('x1'), true),
    [caso.seguinte]: pagina(caso.item('x2'), false),
    [caso.filtrada]: pagina(caso.item('x9'), false),
  }
}

const linhas = (id: string) => screen.queryAllByText(new RegExp(`Mensalidade ${id}`))

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('carregar mais', () => {
  it.each(CASOS)('$nome: o clique duplo traz a página uma vez', async (caso) => {
    const chamadas = simularApi(rotasDe(caso))
    abrir(caso.caminho)
    const botao = await screen.findByRole('button', { name: caso.botao ?? 'Carregar mais' })

    await act(async () => {
      botao.click()
      botao.click()
    })

    await waitFor(() => expect(linhas('x2').length).toBeGreaterThan(0))
    expect(linhas('x2')).toHaveLength(1)
    expect(chamadas.filter((c) => `GET ${c.caminho}` === caso.seguinte)).toHaveLength(1)
  })

  it.each(CASOS)('$nome: a página do filtro anterior é descartada', async (caso) => {
    simularApi(rotasDe(caso))
    const { soltar } = segurar(caso.seguinte)
    const user = userEvent.setup()
    abrir(caso.caminho)
    await user.click(await screen.findByRole('button', { name: caso.botao ?? 'Carregar mais' }))
    await caso.filtrar(user)
    await waitFor(() => expect(linhas('x9')).toHaveLength(1))

    await act(async () => soltar())
    await act(async () => undefined)

    expect(linhas('x2')).toHaveLength(0)
    expect(linhas('x9')).toHaveLength(1)
  })

  it.each(CASOS)('$nome: a falha aparece e o botão continua para tentar de novo', async (caso) => {
    simularApi({ ...rotasDe(caso), [caso.seguinte]: erro(500, 'INTERNAL_ERROR', 'falhou') })
    const user = userEvent.setup()
    abrir(caso.caminho)

    await user.click(await screen.findByRole('button', { name: caso.botao ?? 'Carregar mais' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('falhou')
    expect(screen.getByRole('button', { name: caso.botao ?? 'Carregar mais' })).toBeEnabled()
  })
})
