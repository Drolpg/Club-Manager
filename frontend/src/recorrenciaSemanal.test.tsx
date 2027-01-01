import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { DIAS_DA_SEMANA } from './formatos'
import { abrir } from './test/abrir'
import { simularApi } from './test/api'
import { BIA, COMO_ADMIN, MENSALIDADE, recorrencia } from './test/dados'

const SEMANAL = recorrencia({ periodicidade: 'SEMANAL', dia_vencimento: 5 })
const ROTAS = {
  ...COMO_ADMIN,
  'GET /financeiro/pessoas/?finalidade=devedor': [BIA],
  'GET /financeiro/categorias/?natureza=ENTRADA': [MENSALIDADE],
  'GET /financeiro/recorrencias/': [SEMANAL, recorrencia({ id: 'rec-2', descricao: 'Outra' })],
  'GET /financeiro/suspensoes/': [],
  'POST /financeiro/recorrencias/': [201, { id: 'rec-3' }] as [number, unknown],
  'POST /financeiro/recorrencias/rec-1/editar/': SEMANAL,
}

// A API conta como a semana ISO: 1 é segunda-feira e 7 é domingo.
describe('a recorrência semanal fala em dia da semana', () => {
  it('os dias vão de segunda-feira a domingo', () => {
    expect(DIAS_DA_SEMANA).toEqual([
      'segunda-feira',
      'terça-feira',
      'quarta-feira',
      'quinta-feira',
      'sexta-feira',
      'sábado',
      'domingo',
    ])
  })

  it('a lista escreve o dia; a mensal continua com o número', async () => {
    simularApi(ROTAS)
    abrir('/recorrencias')
    expect(await screen.findByText(/Mensalidade padrão .*\(Semanal\s· sexta-feira\)/)).toBeInTheDocument()
    expect(screen.getByText(/Outra .*\(Mensal\s· dia 10\)/)).toBeInTheDocument()
  })

  it('a nova recomeça a escolha do dia e envia o número da API', async () => {
    const chamadas = simularApi(ROTAS)
    const user = userEvent.setup()
    abrir('/recorrencias')
    const formulario = within(await screen.findByRole('form', { name: 'Nova recorrência' }))
    await user.selectOptions(formulario.getByLabelText('Periodicidade'), 'SEMANAL')
    expect(formulario.getByLabelText('Dia do vencimento')).toHaveValue('')
    await user.selectOptions(formulario.getByLabelText('Dia do vencimento'), 'domingo')
    await user.selectOptions(formulario.getByLabelText('Periodicidade'), 'MENSAL')
    expect(formulario.getByLabelText('Dia do vencimento')).toHaveValue(null)

    await user.selectOptions(formulario.getByLabelText('Periodicidade'), 'SEMANAL')
    await user.selectOptions(formulario.getByLabelText('Dia do vencimento'), 'domingo')
    await formulario.findByRole('option', { name: 'Bia Diretora' })
    await user.selectOptions(formulario.getByLabelText('Devedor'), 'u-1')
    await user.click(formulario.getByRole('button', { name: 'Criar recorrência' }))
    const envio = chamadas.find((c) => c.metodo === 'POST' && c.caminho === '/financeiro/recorrencias/')
    expect(envio?.corpo).toMatchObject({ periodicidade: 'SEMANAL', dia_vencimento: 7 })
  })

  it('a edição abre com o dia salvo e troca pelo nome', async () => {
    const chamadas = simularApi(ROTAS)
    const user = userEvent.setup()
    abrir('/recorrencias')
    await user.click((await screen.findAllByRole('button', { name: 'Editar' }))[0])
    const formulario = within(screen.getByRole('form', { name: 'Editar recorrência' }))
    expect(formulario.getByLabelText('Dia do vencimento')).toHaveDisplayValue('sexta-feira')
    await user.selectOptions(formulario.getByLabelText('Dia do vencimento'), 'segunda-feira')
    await user.click(formulario.getByRole('button', { name: 'Salvar' }))
    const envio = chamadas.find((c) => c.caminho === '/financeiro/recorrencias/rec-1/editar/')
    expect(envio?.corpo).toMatchObject({ dia_vencimento: 1 })
  })
})
