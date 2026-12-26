import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir } from './test/abrir'
import { erro, simularApi } from './test/api'
import { COMO_ADMIN, MENSALIDADE, VAZIA } from './test/dados'

// RF-071: o campo de arquivo mostra o comprovante que vai junto, e nada depois que a entrada foi gravada.

const ROTAS = {
  ...COMO_ADMIN,
  'GET /financeiro/categorias/?natureza=ENTRADA': [MENSALIDADE],
  'GET /financeiro/entradas/resumo/': { total: '0.00', quantidade: 0 },
  'GET /financeiro/entradas/?limite=20': VAZIA,
}

async function registrarComComprovante(resposta: unknown) {
  simularApi({ ...ROTAS, 'POST /financeiro/entradas/': resposta })
  const user = userEvent.setup()
  abrir('/entradas')
  const formulario = within(await screen.findByRole('form', { name: 'Registrar entrada' }))
  const arquivos = () => (formulario.getByLabelText('Comprovante (opcional)') as HTMLInputElement).files
  await user.type(formulario.getByLabelText('Origem'), 'Rifa')
  await user.upload(
    formulario.getByLabelText('Comprovante (opcional)'),
    new File(['x'], 'recibo.png', { type: 'image/png' }),
  )
  expect(arquivos()).toHaveLength(1)
  await user.click(formulario.getByRole('button', { name: 'Registrar entrada' }))
  return { formulario, arquivos }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('comprovante da entrada', () => {
  it('depois de registrar, o campo de arquivo fica vazio', async () => {
    const { formulario, arquivos } = await registrarComComprovante([201, { id: 'ent-2' }])

    await waitFor(() => expect(formulario.getByLabelText('Origem')).toHaveValue(''))
    expect(arquivos()).toHaveLength(0)
  })

  it('se a API recusa, o arquivo escolhido continua no campo', async () => {
    const { arquivos } = await registrarComComprovante(erro(422, 'VALOR_INVALIDO'))

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(arquivos()).toHaveLength(1)
  })
})
