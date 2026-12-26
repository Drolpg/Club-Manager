import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { vezes } from './formatos'
import { abrir } from './test/abrir'
import { erro, simularApi } from './test/api'
import { COMO_ADMIN, MENSALIDADE, REFERENCIAS_DE_GASTOS, VAZIA } from './test/dados'
import { segurar } from './test/segurar'

// RF-049: o lote cria muitas cobranças de uma vez. Antes, a tela diz quantas pessoas, o valor e o total.

const LOTE = 'POST /financeiro/cobrancas/lote/'
const PESSOAS = ['Ana', 'Bia', 'Caio'].map((nome, posicao) => ({ id: `p-${posicao + 1}`, nome }))

async function abrirLote(extras: Record<string, unknown> = {}) {
  const chamadas = simularApi({
    ...COMO_ADMIN,
    'GET /financeiro/categorias/?natureza=ENTRADA': [MENSALIDADE],
    'GET /financeiro/chaves-pix/': [],
    'GET /financeiro/pessoas/?finalidade=devedor': PESSOAS,
    'GET /financeiro/cobrancas/?limite=20': VAZIA,
    'GET /financeiro/referencias-gastos/': { ...REFERENCIAS_DE_GASTOS, diretores_ativos: PESSOAS },
    [LOTE]: [201, []],
    ...extras,
  })
  abrir('/cobrancas')
  const lote = within(await screen.findByRole('form', { name: 'Cobrança em lote' }))
  await lote.findByRole('checkbox', { name: 'Ana' })
  const criar = () => userEvent.click(lote.getByRole('button', { name: 'Criar em lote' }))
  const envios = () => chamadas.filter((c) => c.metodo === 'POST')
  return { lote, criar, envios }
}
const dialogo = async () => within(await screen.findByRole('dialog', { name: 'Criar em lote' }))

afterEach(() => vi.unstubAllGlobals())

describe('confirmação da cobrança em lote', () => {
  it.each([
    [
      ['Ana', 'Caio'],
      '1.500,50',
      'Vai criar uma cobrança de R$ 1.500,50 para 2 pessoas. Total: R$ 3.001,00.',
    ],
    [['Bia'], '80', 'Vai criar uma cobrança de R$ 80,00 para 1 pessoa. Total: R$ 80,00.'],
  ])('para %s, diz quantas pessoas, o valor e o total', async (nomes, valor, texto) => {
    const { lote, criar, envios } = await abrirLote()
    for (const nome of nomes) await userEvent.click(lote.getByRole('checkbox', { name: nome }))
    await userEvent.type(lote.getByLabelText('Valor (R$)'), valor)
    await criar()
    expect((await dialogo()).getByText(texto)).toBeInTheDocument()
    expect(envios()).toHaveLength(0)
  })

  it('para "todos", o número é o teto que a API permite saber', async () => {
    const { lote, criar, envios } = await abrirLote()
    await userEvent.click(lote.getByLabelText('Todos os diretores ativos com cargo'))
    await userEvent.type(lote.getByLabelText('Valor (R$)'), '10')
    await criar()
    expect(
      (await dialogo()).getByText(
        'Vai criar uma cobrança de R$ 10,00 para até 3 pessoas. Total: até R$ 30,00.',
      ),
    ).toBeInTheDocument()
    expect(envios()).toHaveLength(0)
  })

  it('sem saber quantas pessoas são "todos", não envia e diz por quê', async () => {
    const { lote, criar, envios } = await abrirLote({
      'GET /financeiro/referencias-gastos/': erro(500, 'FALHA_DE_TESTE', 'Não deu.'),
    })
    await userEvent.click(lote.getByLabelText('Todos os diretores ativos com cargo'))
    await criar()
    expect(await lote.findByText('Não deu.')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(envios()).toHaveLength(0)
  })

  it('o valor que não se entende é dito, e continua com a API recusá-lo', async () => {
    const { lote, criar } = await abrirLote()
    await userEvent.click(lote.getByRole('checkbox', { name: 'Ana' }))
    await userEvent.type(lote.getByLabelText('Valor (R$)'), 'dez')
    await criar()
    expect((await dialogo()).getByText(/não deixa calcular o total: confira-o\.$/)).toBeInTheDocument()
  })

  it('"Cancelar" não envia e guarda o digitado; confirmar envia uma vez só', async () => {
    const { lote, criar, envios } = await abrirLote()
    const envio = segurar(LOTE)
    await userEvent.click(lote.getByRole('checkbox', { name: 'Ana' }))
    await userEvent.type(lote.getByLabelText('Valor (R$)'), '10')
    await criar()
    await userEvent.click((await dialogo()).getByRole('button', { name: 'Cancelar' }))
    expect(envios()).toHaveLength(0)
    expect(lote.getByLabelText('Valor (R$)')).toHaveValue('10')
    expect(lote.getByRole('checkbox', { name: 'Ana' })).toBeChecked()

    await criar()
    await userEvent.dblClick((await dialogo()).getByRole('button', { name: 'Criar em lote' }))
    envio.soltar()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(envios()).toHaveLength(1)
    expect(envios()[0].corpo).toMatchObject({
      devedor_ids: ['p-1'],
      valor: '10',
      todos_ativos_com_cargo: false,
    })
  })
})

describe('vezes', () => {
  it.each([
    ['0.10', 3, '0.30'],
    ['150', 340, '51000.00'],
    ['99999999.99', 340, '33999999996.60'],
    ['1.5', 2, '3.00'],
    ['abc', 2, null],
    ['1.234', 2, null],
    ['-1.00', 2, null],
  ])('%s × %i', (valor, quantidade, total) => {
    expect(vezes(valor, quantidade)).toBe(total)
  })
})
