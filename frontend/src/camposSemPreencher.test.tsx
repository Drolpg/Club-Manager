import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from './api/client'
import { errosPorCampo } from './mensagens'
import { abrir } from './test/abrir'
import { erro, simularApi } from './test/api'
import { BIA, COMO_ADMIN, REFERENCIAS_DE_GASTOS, VAZIA } from './test/dados'

afterEach(() => vi.unstubAllGlobals())

describe('o que falta preencher é dito em linguagem de gente', () => {
  const UUID_INVALIDO = ['Deve ser um UUID válido.']

  it('no pedido de gasto', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS,
      'POST /financeiro/gastos/': erro(400, 'VALIDATION_ERROR', 'x', {
        categoria_id: UUID_INVALIDO,
        setor_id: UUID_INVALIDO,
      }),
    })
    abrir('/gastos/novo')
    await screen.findByRole('option', { name: 'Transporte' })
    await userEvent.click(screen.getByRole('button', { name: 'Enviar solicitação' }))
    expect(await screen.findAllByText('Escolha uma opção da lista.')).toHaveLength(2)
    for (const rotulo of ['Categoria de saída', 'Setor']) {
      expect(screen.getByLabelText(rotulo)).toBeInvalid()
      expect(screen.getByLabelText(rotulo)).toHaveAccessibleDescription('Escolha uma opção da lista.')
    }
  })

  it('no valor vazio do item', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS,
      'POST /financeiro/gastos/': erro(400, 'VALIDATION_ERROR', 'x', {
        itens: { 0: { valor: [{ message: 'Um número válido é necessário.', code: 'invalid' }] } },
      }),
    })
    abrir('/gastos/novo')
    await screen.findByRole('option', { name: 'Transporte' })
    await userEvent.click(screen.getByRole('button', { name: 'Enviar solicitação' }))
    expect(await screen.findByText('Informe um valor em reais, como 150,00.')).toHaveClass('erro-de-campo')
    expect(screen.getByLabelText('Valor do item 1 (R$)')).toBeInvalid()
    expect(screen.queryByText(/número válido/)).not.toBeInTheDocument()
  })

  it('na proposta de evento', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /eventos/referencias/': {
        categorias: [{ id: 'cat-1', nome: 'Jogo' }],
        aprovadores_eventos: [],
        precisa_indicar_aprovador: false,
        aprovadores_elegiveis: [],
      },
      'POST /eventos/': erro(400, 'VALIDATION_ERROR', 'x', {
        titulo: ['Este campo pode não estar em branco.'],
        categoria_id: UUID_INVALIDO,
        inicio: ['Formato inválido para data e hora. Use um dos formatos a seguir: YYYY-MM-DDThh:mm.'],
      }),
    })
    abrir('/eventos/novo')
    await screen.findByRole('option', { name: 'Jogo' })
    await userEvent.click(screen.getByRole('button', { name: 'Propor evento' }))
    for (const texto of ['Preencha este campo.', 'Escolha uma opção da lista.', 'Informe a data e a hora.']) {
      expect(await screen.findByText(texto)).toHaveClass('erro-de-campo')
    }
    expect(screen.queryByText(/UUID|YYYY/)).not.toBeInTheDocument()
  })

  it('a suspensão com fim antes do início destaca o fim', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/pessoas/?finalidade=devedor': [BIA],
      'GET /financeiro/pessoas/?finalidade=suspensao': [BIA],
      'GET /financeiro/categorias/?natureza=ENTRADA': [],
      'GET /financeiro/recorrencias/': [],
      'GET /financeiro/suspensoes/': [],
      'POST /financeiro/suspensoes/': erro(400, 'VALIDATION_ERROR', 'x', {
        fim: ['O fim não pode ser antes do início.'],
        justificativa: ['Informe a justificativa da suspensão.'],
      }),
    })
    abrir('/recorrencias')
    const formulario = within(await screen.findByRole('form', { name: 'Nova suspensão' }))
    await formulario.findByRole('option', { name: 'Bia Diretora' })
    await userEvent.selectOptions(formulario.getByLabelText('Diretor'), 'u-1')
    await userEvent.click(formulario.getByRole('button', { name: 'Suspender' }))
    expect(await formulario.findByText('O fim não pode ser antes do início.')).toHaveClass('erro-de-campo')
    expect(formulario.getByLabelText('Fim (opcional)')).toBeInvalid()
    expect(formulario.getByText('Informe a justificativa da suspensão.')).toHaveClass('erro-de-campo')
  })

  it.each([
    ['Deve ser um UUID válido.', 'Escolha uma opção da lista.'],
    ['Formato de data inválido. Use um dos formatos a seguir: YYYY-MM-DD.', 'Informe a data.'],
    [
      'Formato inválido para data e hora. Use um dos formatos a seguir: YYYY-MM-DDThh:mm[:ss[.uuuuuu]].',
      'Informe a data e a hora.',
    ],
    ['Este campo pode não estar em branco.', 'Preencha este campo.'],
    ['Um número válido é necessário.', 'Informe um valor em reais, como 150,00.'],
    ['Escolha outra data.', 'Escolha outra data.'],
  ])('"%s" vira "%s"', (daApi, naTela) => {
    const falha = new ApiError(400, 'VALIDATION_ERROR', 'x', { campo: [daApi] })
    expect(errosPorCampo(falha)).toEqual({ campo: [naTela] })
  })

  it('a categoria recusada na cobrança aparece no campo', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/cobrancas/?limite=20': VAZIA,
      'GET /financeiro/categorias/?natureza=ENTRADA': [],
      'GET /financeiro/chaves-pix/': [],
      'GET /financeiro/pessoas/?finalidade=devedor': [BIA],
      'POST /financeiro/cobrancas/': erro(400, 'VALIDATION_ERROR', 'x', {
        categoria_id: ['Deve ser um UUID válido.'],
      }),
    })
    abrir('/cobrancas')
    const formulario = within(await screen.findByRole('form', { name: 'Nova cobrança avulsa' }))
    await formulario.findByRole('option', { name: 'Bia Diretora' })
    await userEvent.selectOptions(formulario.getByLabelText('Devedor'), 'u-1')
    await userEvent.click(formulario.getByRole('button', { name: 'Criar cobrança' }))
    await waitFor(() => expect(formulario.getByLabelText('Categoria')).toBeInvalid())
    expect(formulario.getByText('Escolha uma opção da lista.')).toHaveClass('erro-de-campo')
  })
})
