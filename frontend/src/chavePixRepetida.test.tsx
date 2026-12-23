import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir } from './test/abrir'
import { erro, simularApi, type Chamada } from './test/api'
import { confirmarNoDialogo } from './test/confirmar'
import { AGORA, COMO_ADMIN } from './test/dados'

// RN-031: a API recusa a chave Pix que já existe. A tela orienta, guarda o que foi digitado e busca a lista
// de novo, porque a chave pode ter sido gravada por um envio que ficou sem resposta.

const TEXTO =
  'Esta chave Pix já está cadastrada. Veja na lista: se estiver ativa, marque-a como padrão para usá-la; ' +
  'se estiver inativa, reative-a.'
const LISTA = 'GET /financeiro/chaves-pix/?todas=1'
const RECUSA = erro(409, 'CHAVE_PIX_JA_CADASTRADA')

const chave = (id: string, valor: string, extra: Record<string, unknown> = {}) => ({
  id,
  tipo: 'EMAIL',
  chave: valor,
  nome_recebedor: 'Clube Exemplo',
  cidade: 'Curitiba',
  padrao: false,
  ativa: true,
  criada_em: AGORA,
  ...extra,
})
const JA_EXISTE = chave('pix-1', 'repetida@clube.example')
const OUTRA = chave('pix-2', 'outra@clube.example')

const buscasDaLista = (chamadas: Chamada[]) =>
  chamadas.filter((c) => c.metodo === 'GET' && c.caminho.startsWith('/financeiro/chaves-pix/')).length

/** A primeira busca ainda não traz a chave que já existe; a seguinte traz. */
function abrirCom(antes: unknown[], depois: unknown[], rotas: Record<string, unknown>) {
  let buscas = 0
  const chamadas = simularApi({
    ...COMO_ADMIN,
    'GET /financeiro/categorias/?todas=1': [],
    [LISTA]: () => (buscas++ === 0 ? antes : depois),
    ...rotas,
  })
  abrir('/configuracao/financeiro')
  return chamadas
}

afterEach(() => vi.unstubAllGlobals())

describe('chave Pix que já está cadastrada', () => {
  it('no cadastro, orienta, guarda o que foi digitado e mostra a que existe', async () => {
    abrirCom([], [JA_EXISTE], { 'POST /financeiro/chaves-pix/': RECUSA })
    const user = userEvent.setup()
    const formulario = within(await screen.findByRole('form', { name: 'Nova chave Pix' }))
    await user.type(formulario.getByLabelText('Chave'), 'repetida@clube.example')
    await user.type(formulario.getByLabelText('Nome do recebedor'), 'Clube Exemplo')
    await user.type(formulario.getByLabelText('Cidade'), 'Curitiba')
    await user.click(formulario.getByLabelText('Definir como chave padrão'))
    await user.click(formulario.getByRole('button', { name: 'Cadastrar chave Pix' }))
    await confirmarNoDialogo(user, 'Cadastrar chave Pix')

    expect(await screen.findByText(/E-mail: repetida@clube\.example/)).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(TEXTO)
    expect(formulario.getByLabelText('Chave')).toHaveValue('repetida@clube.example')
    expect(formulario.getByLabelText('Nome do recebedor')).toHaveValue('Clube Exemplo')
    expect(formulario.getByLabelText('Cidade')).toHaveValue('Curitiba')
    expect(formulario.getByLabelText('Definir como chave padrão')).toBeChecked()
  })

  it('na edição, o formulário continua aberto com o que foi digitado', async () => {
    abrirCom([OUTRA], [OUTRA, JA_EXISTE], { 'POST /financeiro/chaves-pix/pix-2/editar/': RECUSA })
    const user = userEvent.setup()
    await screen.findByText(/outra@clube\.example/)
    const lista = within(screen.getByRole('region', { name: 'Chaves Pix' }))
    await user.click(lista.getByRole('button', { name: 'Editar' }))
    const item = within(lista.getByRole('listitem'))
    await user.clear(item.getByLabelText('Chave'))
    await user.type(item.getByLabelText('Chave'), 'repetida@clube.example')
    await user.click(item.getByRole('button', { name: 'Salvar chave' }))
    await confirmarNoDialogo(user, 'Salvar')

    expect(await screen.findByText(/E-mail: repetida@clube\.example/)).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(TEXTO)
    expect(item.getByLabelText('Chave')).toHaveValue('repetida@clube.example')
  })

  it('outra recusa não busca a lista de novo', async () => {
    const chamadas = abrirCom([OUTRA], [OUTRA], {
      'POST /financeiro/chaves-pix/pix-2/marcar-padrao/': erro(422, 'CHAVE_PIX_INATIVA'),
    })
    const user = userEvent.setup()
    await screen.findByText(/outra@clube\.example/)
    const antes = buscasDaLista(chamadas)
    await user.click(screen.getByRole('button', { name: 'Marcar padrão' }))
    await confirmarNoDialogo(user, 'Marcar padrão')

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Esta chave Pix está inativa.'))
    expect(buscasDaLista(chamadas)).toBe(antes)
  })
})
