import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ADMIN, DIRETOR, erro, simularApi } from './test/api'
import { COMO_ADMIN, REFERENCIAS_DE_GASTOS } from './test/dados'
import { abrirComEndereco } from './test/navegar'

const FIM = 'A sua sessão acabou.'
const SEM_SESSAO = erro(401, 'NOT_AUTHENTICATED', 'As credenciais de autenticação não foram fornecidas.')
const GASTO = 'POST /financeiro/gastos/'

/** A sessão cai enquanto a pessoa preenche o pedido de gasto. `quemEntra` é quem entra depois. */
function comSessaoQueCai(quemEntra: unknown = ADMIN) {
  const estado = { viva: true }
  const seViva = (resposta: unknown) => () => (estado.viva ? resposta : SEM_SESSAO)
  const chamadas = simularApi({
    ...COMO_ADMIN,
    'GET /notificacoes/resumo/': seViva({ nao_lidas: 0, mais_recente_id: null }),
    'GET /financeiro/referencias-gastos/': seViva(REFERENCIAS_DE_GASTOS),
    [GASTO]: seViva([201, { id: 's-9' }]),
    'POST /acesso/sessao/': () => {
      estado.viva = true
      return { usuario: quemEntra }
    },
  })
  return { chamadas, estado }
}

async function preencherEEnviar() {
  await userEvent.type(await screen.findByLabelText('Descrição geral'), 'Van para o jogo')
  await screen.findByRole('option', { name: 'Transporte' })
  await userEvent.selectOptions(screen.getByLabelText('Categoria de saída'), 'cat-s1')
  await userEvent.selectOptions(screen.getByLabelText('Setor'), 'set-1')
  await userEvent.type(screen.getByLabelText('Descrição do item 1'), 'Van')
  await userEvent.type(screen.getByLabelText('Valor do item 1 (R$)'), '100,00')
  await userEvent.click(screen.getByRole('button', { name: 'Enviar solicitação' }))
}

async function entrarDeNovo() {
  await userEvent.click(await screen.findByRole('button', { name: 'Entrar de novo' }))
  const dialogo = within(await screen.findByRole('dialog', { name: 'Entrar de novo' }))
  await userEvent.type(dialogo.getByLabelText('Senha'), 'uma-senha-comprida')
  await userEvent.click(dialogo.getByRole('button', { name: 'Entrar' }))
}

afterEach(() => vi.unstubAllGlobals())

describe('sessão vencida', () => {
  it('avisa, deixa entrar sem sair da tela e guarda o que foi digitado', async () => {
    const { chamadas, estado } = comSessaoQueCai()
    const endereco = abrirComEndereco('/gastos/novo')
    await screen.findByRole('option', { name: 'Transporte' })
    estado.viva = false
    await preencherEEnviar()

    expect(await screen.findByText(FIM)).toBeInTheDocument()
    expect(screen.queryByText(/credenciais de autenticação/)).not.toBeInTheDocument()

    await entrarDeNovo()
    await waitFor(() => expect(screen.queryByText(FIM)).not.toBeInTheDocument())
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(endereco()).toBe('/gastos/novo')
    expect(screen.getByLabelText('Descrição geral')).toHaveValue('Van para o jogo')
    // O foco não cai no nada: vai para o conteúdo.
    expect(document.activeElement).toHaveAttribute('id', 'conteudo')
    // O usuário já vem preenchido, e só ele.
    expect(chamadas.find((c) => c.metodo === 'POST' && c.caminho === '/acesso/sessao/')?.corpo).toEqual({
      identificador: 'ana.admin',
      senha: 'uma-senha-comprida',
    })

    await userEvent.click(screen.getByRole('button', { name: 'Enviar solicitação' }))
    await waitFor(() => expect(endereco()).toBe('/solicitacoes/s-9'))
  })

  it('a tela que não carregou carrega de novo depois de entrar', async () => {
    const { estado } = comSessaoQueCai()
    estado.viva = false
    abrirComEndereco('/gastos/novo')
    await screen.findByText(FIM)
    expect(screen.queryByRole('option', { name: 'Transporte' })).not.toBeInTheDocument()
    await entrarDeNovo()
    expect(await screen.findByRole('option', { name: 'Transporte' })).toBeInTheDocument()
  })

  it('se outra pessoa entra, nada do que a primeira digitou continua na tela', async () => {
    const { estado } = comSessaoQueCai({ ...DIRETOR, tem_cargo: true })
    const endereco = abrirComEndereco('/gastos/novo')
    await screen.findByRole('option', { name: 'Transporte' })
    estado.viva = false
    await preencherEEnviar()
    await entrarDeNovo()
    await waitFor(() => expect(endereco()).toBe('/'))
    expect(screen.queryByDisplayValue('Van para o jogo')).not.toBeInTheDocument()
    expect(screen.queryByText(FIM)).not.toBeInTheDocument()
  })

  it('a senha errada fica no diálogo, e fechar mantém o aviso e o digitado', async () => {
    const { estado } = comSessaoQueCai(ADMIN)
    simularComSenhaErrada(estado)
    abrirComEndereco('/gastos/novo')
    await screen.findByRole('option', { name: 'Transporte' })
    estado.viva = false
    await preencherEEnviar()
    await entrarDeNovo()
    expect(await screen.findByText('Usuário ou senha inválidos.')).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText(FIM)).toBeInTheDocument()
    expect(screen.getByLabelText('Descrição geral')).toHaveValue('Van para o jogo')
  })

  it('falta de permissão não é sessão vencida', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/referencias-gastos/': erro(403, 'PERMISSION_DENIED'),
    })
    abrirComEndereco('/gastos/novo')
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeInTheDocument()
    expect(screen.queryByText(FIM)).not.toBeInTheDocument()
  })
})

function simularComSenhaErrada(estado: { viva: boolean }) {
  const seViva = (resposta: unknown) => () => (estado.viva ? resposta : SEM_SESSAO)
  simularApi({
    ...COMO_ADMIN,
    'GET /financeiro/referencias-gastos/': seViva(REFERENCIAS_DE_GASTOS),
    [GASTO]: seViva([201, { id: 's-9' }]),
    'POST /acesso/sessao/': erro(401, 'CREDENCIAIS_INVALIDAS'),
  })
}
