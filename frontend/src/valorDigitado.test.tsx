import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from './api/client'
import { somarCentavos, valorParaApi } from './formatos'
import { confirmarNoDialogo } from './test/confirmar'
import { errosPorCampo, errosPorItem } from './mensagens'
import { abrir } from './test/abrir'
import { erro, simularApi } from './test/api'
import {
  BIA,
  COMO_ADMIN,
  MENSALIDADE,
  REFERENCIAS_DE_GASTOS,
  VAZIA,
  detalheDaCobranca,
  detalheDaSaida,
  evento,
  recorrencia,
} from './test/dados'
import { escolherPessoa } from './test/escolherPessoa'

// RNF-11: o valor digitado à brasileira vai à API na forma dela, com a mesma regra do aplicativo.

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('valorParaApi', () => {
  it.each([
    ['150,00', '150.00'],
    ['1500,00', '1500.00'],
    ['1.500,00', '1500.00'],
    ['0,5', '0.5'],
    ['150.00', '150.00'],
    ['10.5', '10.5'],
    [' 99.9 ', '99.9'],
    ['1.500', '1500'],
    [' 2.000 ', '2000'],
    ['150.000', '150000'],
    ['1.234.567,89', '1234567.89'],
    ['-1.500,00', '-1500.00'],
    ['', ''],
    ['   ', ''],
  ])('"%s" vai como "%s"', (digitado, esperado) => {
    expect(valorParaApi(digitado)).toBe(esperado)
  })

  it.each([
    '1.50.00',
    '15.00,5',
    '1,2,3',
    '1,500.00',
    '1.5000',
    '0.500',
    '01.500',
    '1500.000',
    '1.500,',
    '.500',
    'abc',
  ])('"%s" é ambíguo ou malformado e segue como foi digitado', (digitado) => {
    expect(valorParaApi(digitado)).toBe(digitado)
  })

  it('a soma dos valores lidos não usa ponto flutuante', () => {
    expect(somarCentavos(['1.500,00', '0,10', '0,20'].map(valorParaApi))).toBe('1500.30')
  })
})

describe('erros de cada item de uma lista', () => {
  const mensagem = (texto: string) => [{ message: texto, code: 'invalid' }]
  const falha = (details: unknown) => new ApiError(400, 'VALIDATION_ERROR', 'x', details)

  it('separa os motivos por posição', () => {
    const aninhado = falha({ parcelas: [{}, { valor: mensagem('Valor inválido.') }] })
    expect(errosPorItem(aninhado, 'parcelas')).toEqual([{}, { valor: ['Valor inválido.'] }])
    expect(errosPorCampo(aninhado)).toEqual({})
  })

  it('lê o objeto por posição, com o motivo em objeto ou em texto', () => {
    const porPosicao = falha({
      parcelas: { 1: { valor: mensagem('Valor inválido.') }, 3: { vencimento: ['Data inválida.'] } },
    })
    expect(errosPorItem(porPosicao, 'parcelas')).toEqual([
      {},
      { valor: ['Valor inválido.'] },
      {},
      { vencimento: ['Data inválida.'] },
    ])
    expect(errosPorCampo(porPosicao)).toEqual({})
  })

  it('o motivo da lista inteira continua no campo', () => {
    const daLista = falha({ itens: mensagem('Informe um item.') })
    expect(errosPorItem(daLista, 'itens')).toEqual([])
    expect(errosPorCampo(daLista)).toEqual({ itens: ['Informe um item.'] })
  })

  it('outro erro não tem motivos por item', () => {
    expect(errosPorItem(new Error('x'), 'itens')).toEqual([])
    expect(errosPorItem(falha(null), 'itens')).toEqual([])
  })
})

const DA_COBRANCA = {
  'GET /financeiro/categorias/?natureza=ENTRADA': [MENSALIDADE],
  'GET /financeiro/chaves-pix/': [],
  'GET /financeiro/pessoas/?finalidade=devedor': [BIA],
  'GET /financeiro/cobrancas/?limite=20': VAZIA,
}
const DA_RECORRENCIA = {
  'GET /financeiro/pessoas/?finalidade=devedor': [BIA],
  'GET /financeiro/pessoas/?finalidade=suspensao': [BIA],
  'GET /financeiro/categorias/?natureza=ENTRADA': [MENSALIDADE],
  'GET /financeiro/recorrencias/': [recorrencia()],
  'GET /financeiro/suspensoes/': [],
}
const DA_RENEGOCIACAO = {
  'GET /financeiro/cobrancas/c-1/': detalheDaCobranca('c-1', { situacao: 'ATRASADA', acoes: ['renegociar'] }),
  'GET /financeiro/cobrancas/c-1/historico/': [],
  'GET /aprovacoes/motivos/?tipo_de_decisao=financeiro.divida_decidir': [],
}
const DA_SAIDA = {
  'GET /financeiro/saidas/s-1/': detalheDaSaida('s-1', {
    acoes: ['enviar_recurso', 'prestar_contas', 'devolver_sobra', 'pedir_complemento'],
  }),
  'GET /financeiro/saidas/s-1/historico/': [],
  'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS,
}
const DO_EVENTO = {
  'GET /eventos/ev-1/': evento(),
  'GET /eventos/ev-1/historico/': [],
  'GET /aprovacoes/solicitacoes/sol-1/': erro(404, 'NOT_FOUND'),
  'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS,
}

interface Caso {
  nome: string
  caminho: string
  rotas: Record<string, unknown>
  antes?: string
  /** O envio sai do diálogo de confirmação. */
  confirma?: boolean
  formulario: string
  campo: string
  botao: string
  envio: string
  lista?: 'itens' | 'parcelas'
  /** O item desta rota é conferido pela regra do gasto, e o motivo vem só como texto. */
  motivoEmTexto?: boolean
  comprovante?: string
  /** O campo em que a pessoa é escolhida antes do envio. */
  pessoa?: string
}

const CASOS: Caso[] = [
  {
    nome: 'cobrança avulsa',
    caminho: '/cobrancas',
    rotas: DA_COBRANCA,
    formulario: 'Nova cobrança avulsa',
    campo: 'Valor (R$)',
    botao: 'Criar cobrança',
    pessoa: 'Devedor',
    envio: '/financeiro/cobrancas/',
  },
  {
    nome: 'cobrança em lote',
    caminho: '/cobrancas',
    rotas: DA_COBRANCA,
    formulario: 'Cobrança em lote',
    campo: 'Valor (R$)',
    botao: 'Criar em lote',
    confirma: true,
    pessoa: 'caixa',
    envio: '/financeiro/cobrancas/lote/',
  },
  {
    nome: 'entrada',
    caminho: '/entradas',
    rotas: {
      'GET /financeiro/categorias/?natureza=ENTRADA': [MENSALIDADE],
      'GET /financeiro/entradas/resumo/': { total: '0.00', quantidade: 0 },
      'GET /financeiro/entradas/?limite=20': VAZIA,
    },
    formulario: 'Registrar entrada',
    campo: 'Valor (R$)',
    botao: 'Registrar entrada',
    envio: '/financeiro/entradas/',
  },
  {
    nome: 'recorrência nova',
    caminho: '/recorrencias',
    rotas: DA_RECORRENCIA,
    formulario: 'Nova recorrência',
    campo: 'Valor (R$)',
    botao: 'Criar recorrência',
    pessoa: 'Devedor',
    envio: '/financeiro/recorrencias/',
  },
  {
    nome: 'edição da recorrência',
    caminho: '/recorrencias',
    rotas: DA_RECORRENCIA,
    antes: 'Editar',
    formulario: 'Editar recorrência',
    campo: 'Valor (R$)',
    botao: 'Salvar',
    envio: '/financeiro/recorrencias/rec-1/editar/',
  },
  {
    nome: 'parcela da renegociação',
    caminho: '/cobrancas/c-1',
    rotas: DA_RENEGOCIACAO,
    antes: 'Renegociar',
    formulario: 'Renegociar',
    campo: 'Valor da parcela 1 (R$)',
    botao: 'Confirmar',
    envio: '/financeiro/cobrancas/c-1/renegociar/',
    lista: 'parcelas',
  },
  {
    nome: 'item do pedido de gasto',
    caminho: '/gastos/novo',
    rotas: { 'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS },
    formulario: 'Nova solicitação de gasto',
    campo: 'Valor do item 1 (R$)',
    botao: 'Enviar solicitação',
    envio: '/financeiro/gastos/',
    lista: 'itens',
  },
  {
    nome: 'item do orçamento',
    caminho: '/eventos/ev-1',
    rotas: DO_EVENTO,
    formulario: 'Abrir orçamento',
    campo: 'Valor do item 1 (R$)',
    botao: 'Abrir orçamento',
    envio: '/eventos/ev-1/orcamento/',
    lista: 'itens',
    motivoEmTexto: true,
  },
  {
    nome: 'item do complemento',
    caminho: '/saidas/s-1',
    rotas: DA_SAIDA,
    antes: 'Pedir complemento',
    formulario: 'Pedir complemento',
    campo: 'Valor do item 1 (R$)',
    botao: 'Confirmar',
    envio: '/financeiro/saidas/s-1/complementos/',
    lista: 'itens',
  },
  {
    nome: 'envio do recurso',
    caminho: '/saidas/s-1',
    rotas: DA_SAIDA,
    antes: 'Enviar recurso',
    formulario: 'Enviar recurso',
    campo: 'Valor enviado (R$)',
    botao: 'Confirmar',
    envio: '/financeiro/saidas/s-1/envios/',
    comprovante: 'Comprovante do envio (obrigatório)',
  },
  {
    nome: 'prestação de contas',
    caminho: '/saidas/s-1',
    rotas: DA_SAIDA,
    antes: 'Prestar contas',
    formulario: 'Prestar contas',
    campo: 'Total gasto (R$)',
    botao: 'Confirmar',
    envio: '/financeiro/saidas/s-1/prestacoes/',
  },
  {
    nome: 'devolução da sobra',
    caminho: '/saidas/s-1',
    rotas: DA_SAIDA,
    antes: 'Devolver sobra',
    formulario: 'Devolver sobra',
    campo: 'Valor devolvido (R$)',
    botao: 'Confirmar',
    envio: '/financeiro/saidas/s-1/devolucoes/',
  },
]

const MOTIVO = 'Um número válido é necessário.'
const NA_TELA = 'Informe um valor em reais, como 150,00.'

describe('valor digitado nos formulários', () => {
  it.each(CASOS)('$nome: vai na forma da API, e o campo mostra a recusa', async (caso) => {
    const doValor = { valor: [caso.motivoEmTexto ? MOTIVO : { message: MOTIVO, code: 'invalid' }] }
    const chamadas = simularApi({
      ...COMO_ADMIN,
      ...caso.rotas,
      [`POST ${caso.envio}`]: erro(
        400,
        'VALIDATION_ERROR',
        'x',
        caso.lista ? { [caso.lista]: { 0: doValor } } : doValor,
      ),
    })
    const user = userEvent.setup()
    abrir(caso.caminho)
    if (caso.antes) await user.click(await screen.findByRole('button', { name: caso.antes }))
    const quadro = await screen.findByRole('form', { name: caso.formulario })
    const formulario = within(quadro)
    if (caso.pessoa) await escolherPessoa(quadro, caso.pessoa, BIA.nome)
    if (caso.comprovante) {
      const recibo = new File(['x'], 'recibo.png', { type: 'image/png' })
      await user.upload(formulario.getByLabelText(caso.comprovante), recibo)
    }
    const campo = formulario.getByLabelText(caso.campo)
    await user.clear(campo)
    await user.type(campo, '1.500,00')
    const botao = formulario.getByRole('button', { name: caso.botao })
    await waitFor(() => expect(botao).toBeEnabled())

    await user.click(botao)
    if (caso.confirma) await confirmarNoDialogo(user, caso.botao)

    expect(await formulario.findByText(NA_TELA)).toHaveClass('erro-de-campo')
    expect(campo).toHaveAttribute('aria-invalid', 'true')
    const corpo = chamadas.find((c) => c.metodo === 'POST' && c.caminho === caso.envio)?.corpo as Record<
      string,
      unknown
    >
    const enviado = caso.lista ? (corpo[caso.lista] as Record<string, unknown>[])[0] : corpo
    expect(enviado.valor).toBe('1500.00')
    expect(screen.queryByText(/\[object Object\]/)).not.toBeInTheDocument()
    // Só o campo do formulário enviado é marcado, mesmo com outro formulário igual na tela.
    expect(screen.getAllByText(NA_TELA)).toHaveLength(1)
  })
})

describe('lista de itens do gasto', () => {
  const ROTAS = {
    ...COMO_ADMIN,
    'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS,
  }

  it('o total lê o valor como ele será enviado', async () => {
    simularApi(ROTAS)
    const user = userEvent.setup()
    abrir('/gastos/novo')
    await user.type(await screen.findByLabelText('Valor do item 1 (R$)'), '1.500')
    await user.click(screen.getByRole('button', { name: 'Adicionar item' }))
    await user.type(screen.getByLabelText('Valor do item 2 (R$)'), '1.500,50')

    expect(screen.getByText('Total calculado: R$ 3.000,50')).toBeInTheDocument()
  })

  it('cada item mostra o próprio erro, e remover um item não passa o erro para outro', async () => {
    simularApi({
      ...ROTAS,
      'POST /financeiro/gastos/': erro(400, 'VALIDATION_ERROR', 'x', {
        itens: { 1: { valor: [{ message: MOTIVO, code: 'invalid' }] } },
      }),
    })
    const user = userEvent.setup()
    abrir('/gastos/novo')
    const adicionar = await screen.findByRole('button', { name: 'Adicionar item' })
    await user.click(adicionar)
    await user.click(adicionar)

    await user.click(screen.getByRole('button', { name: 'Enviar solicitação' }))

    await screen.findByText(NA_TELA)
    expect(screen.getByLabelText('Valor do item 1 (R$)')).toHaveAttribute('aria-invalid', 'false')
    expect(screen.getByLabelText('Valor do item 2 (R$)')).toHaveAttribute('aria-invalid', 'true')
    await user.click(screen.getByRole('button', { name: 'Remover item 2' }))
    expect(screen.queryByText(NA_TELA)).not.toBeInTheDocument()
    // Com um item novo no lugar, a lista volta ao tamanho do envio, mas as posições já são outras.
    await user.click(adicionar)
    expect(screen.getByLabelText('Valor do item 3 (R$)')).toBeInTheDocument()
    expect(screen.queryByText(NA_TELA)).not.toBeInTheDocument()
  })
})
