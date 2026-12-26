import { screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { abrir } from './test/abrir'
import { erro, simularApi } from './test/api'
import { confirmarNoDialogo } from './test/confirmar'
import { COMO_ADMIN } from './test/dados'

// O cadastro de uma chave Pix cai, talvez já gravado, e a pessoa muda outra chave antes de reenviá-lo. Com a
// mudança aceita, o reenvio é um pedido novo: a resposta guardada diria que a do cadastro é a padrão, e a
// cobrança seguinte usaria a outra (ADR-030).

const CADASTRO = '/financeiro/chaves-pix/'
const PIX = {
  id: 'pix-2',
  tipo: 'EMAIL',
  chave: 'pix2@clube.example',
  nome_recebedor: 'Clube Exemplo',
  cidade: 'Curitiba',
  padrao: false,
  ativa: true,
}

const cair = () => {
  throw new TypeError('Failed to fetch')
}

type Mudanca = [acao: string, botao: string, confirmar: string]
const MARCAR_PADRAO: Mudanca = ['marcar-padrao', 'Marcar padrão', 'Marcar padrão']
const MUDANCAS: Mudanca[] = [
  MARCAR_PADRAO,
  ['editar', 'Salvar chave', 'Salvar'],
  ['desativar', 'Desativar', 'Desativar'],
  ['reativar', 'Reativar', 'Reativar'],
]

afterEach(() => vi.unstubAllGlobals())

async function mudar(user: UserEvent, [acao, botao, confirmar]: Mudanca) {
  if (acao === 'editar') await user.click(screen.getByRole('button', { name: 'Editar' }))
  await user.click(screen.getByRole('button', { name: botao }))
  await confirmarNoDialogo(user, confirmar)
}

/** O cadastro cai, a mudança (se houver) acontece e o formulário é reenviado igual: as chaves dos envios. */
async function chavesDoCadastro(resposta: unknown, mudanca?: Mudanca) {
  let cadastros = 0
  const rotaDaMudanca = `${CADASTRO}pix-2/${mudanca?.[0]}/`
  const chamadas = simularApi({
    ...COMO_ADMIN,
    'GET /financeiro/categorias/?todas=1': [],
    'GET /financeiro/chaves-pix/?todas=1': [{ ...PIX, ativa: mudanca?.[0] !== 'reativar' }],
    [`POST ${CADASTRO}`]: () => {
      cadastros += 1
      return cadastros === 1 ? cair() : [201, { ...PIX, id: 'pix-1', padrao: true }]
    },
    [`POST ${rotaDaMudanca}`]: resposta,
  })
  const enviados = (caminho: string) =>
    chamadas.filter((chamada) => chamada.metodo === 'POST' && chamada.caminho === caminho)
  const user = userEvent.setup()
  abrir('/configuracao/financeiro')
  await screen.findByText(/pix2@clube/)
  const formulario = within(screen.getByRole('form', { name: 'Nova chave Pix' }))
  await user.type(formulario.getByLabelText('Chave'), 'pix1@clube.example')
  await user.type(formulario.getByLabelText('Nome do recebedor'), 'Clube Exemplo')
  await user.type(formulario.getByLabelText('Cidade'), 'Curitiba')
  await user.click(formulario.getByLabelText('Definir como chave padrão'))
  const cadastrar = async () => {
    await user.click(formulario.getByRole('button', { name: 'Cadastrar chave Pix' }))
    await confirmarNoDialogo(user, 'Cadastrar chave Pix')
  }

  await cadastrar()
  expect(await screen.findByText(/ele não se repete/)).toBeInTheDocument()
  if (mudanca) {
    await mudar(user, mudanca)
    await waitFor(() => expect(enviados(rotaDaMudanca)).toHaveLength(1))
  }
  await cadastrar()

  await waitFor(() => expect(enviados(CADASTRO)).toHaveLength(2))
  const [primeiro, segundo] = enviados(CADASTRO)
  expect(segundo.corpo).toEqual(primeiro.corpo)
  const chaves = [primeiro, segundo].map((envio) => envio.cabecalhos['Idempotency-Key'])
  expect(chaves.every(Boolean)).toBe(true)
  return chaves
}

it.each(MUDANCAS)('%s aceito: o cadastro reenviado leva chave nova', async (...mudanca) => {
  const chaves = await chavesDoCadastro(PIX, mudanca)

  expect(chaves[1]).not.toBe(chaves[0])
})

it.each(MUDANCAS)('%s recusado: o cadastro reenviado repete a chave', async (...mudanca) => {
  const chaves = await chavesDoCadastro(erro(422, 'CHAVE_PIX_INATIVA'), mudanca)

  expect(chaves[1]).toBe(chaves[0])
})

it('mudança sem resposta: o cadastro reenviado repete a chave', async () => {
  const chaves = await chavesDoCadastro(cair, MARCAR_PADRAO)

  expect(chaves[1]).toBe(chaves[0])
})

it('sem mudança no meio, o cadastro reenviado repete a chave', async () => {
  const chaves = await chavesDoCadastro(null)

  expect(chaves[1]).toBe(chaves[0])
})
