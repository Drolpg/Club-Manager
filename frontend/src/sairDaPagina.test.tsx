import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import user from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DIRETOR, erro, simularApi } from './test/api'
import { COMO_ADMIN, REFERENCIAS_DE_GASTOS, VAZIA, detalheDaCobranca } from './test/dados'
import { abrirComEndereco } from './test/navegar'
import { segurar } from './test/segurar'

// Sair da página com um formulário preenchido pergunta antes, com o roteador e o histórico de verdade.

// Sem a espera por tecla: a tela inteira é pesada no jsdom, e um estouro contaminaria o teste seguinte.
const userEvent = user.setup({ delay: null })

const PREFERENCIAS = 'GET /notificacoes/preferencias/'
const ROTAS = {
  ...COMO_ADMIN,
  'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS,
  [PREFERENCIAS]: { aviso_na_tela: true, email_informativos: true },
}
const TEXTO = 'Descartar o que você preencheu? Ainda não foi enviado e vai se perder.'

const descricao = () => screen.findByLabelText('Descrição geral')
const pergunta = async () => within(await screen.findByRole('dialog', { name: 'Descartar' }))
const irAPreferencias = () => userEvent.click(screen.getByRole('link', { name: 'Preferências' }))
/** Se o navegador perguntaria ao fechar a aba. */
const fecharPergunta = () => !fireEvent(window, new Event('beforeunload', { cancelable: true }))
const respirar = () => act(async () => new Promise((ok) => setTimeout(ok, 50)))

/** Chega a "Pedir gasto" por um link, para haver aonde voltar, e digita. */
async function preencherGasto(extras: Record<string, unknown> = {}) {
  const chamadas = simularApi({ ...ROTAS, ...extras })
  const endereco = abrirComEndereco('/preferencias')
  await userEvent.click(await screen.findByRole('link', { name: 'Pedir gasto' }))
  await userEvent.type(await descricao(), 'Van para o jogo')
  return { endereco, chamadas }
}

afterEach(() => vi.unstubAllGlobals())

describe('sair com o formulário preenchido', () => {
  it('por um link: "Cancelar" fica com o texto, e "Descartar" sai', async () => {
    const { endereco } = await preencherGasto()
    await irAPreferencias()
    expect((await pergunta()).getByText(TEXTO)).toBeInTheDocument()
    await userEvent.click((await pergunta()).getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(endereco()).toBe('/gastos/novo')
    expect(await descricao()).toHaveValue('Van para o jogo')

    await irAPreferencias()
    await userEvent.click((await pergunta()).getByRole('button', { name: 'Descartar' }))
    expect(await screen.findByLabelText('Aviso na tela')).toBeInTheDocument()
    expect(endereco()).toBe('/preferencias')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('pelo "voltar" do navegador: o endereço fica, e "Descartar" volta', async () => {
    const { endereco } = await preencherGasto()
    act(() => window.history.back())
    await userEvent.click((await pergunta()).getByRole('button', { name: 'Cancelar' }))
    await respirar()
    expect(endereco()).toBe('/gastos/novo')
    expect(window.location.pathname).toBe('/gastos/novo')
    expect(await descricao()).toHaveValue('Van para o jogo')

    act(() => window.history.back())
    await userEvent.click((await pergunta()).getByRole('button', { name: 'Descartar' }))
    await waitFor(() => expect(endereco()).toBe('/preferencias'))
    expect(window.location.pathname).toBe('/preferencias')
  })

  it('ao fechar a aba, só com algo preenchido', async () => {
    simularApi(ROTAS)
    abrirComEndereco('/gastos/novo')
    const campo = await descricao()
    expect(fecharPergunta()).toBe(false)
    await userEvent.type(campo, 'a')
    expect(fecharPergunta()).toBe(true)
  })

  it('o Esc fecha a pergunta e fica', async () => {
    const { endereco } = await preencherGasto()
    await irAPreferencias()
    await pergunta()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(endereco()).toBe('/gastos/novo')
  })

  it('vale para o formulário de uma ação aberta', async () => {
    simularApi({
      ...ROTAS,
      'GET /financeiro/cobrancas/c-1/': detalheDaCobranca('c-1', { acoes: ['questionar'] }),
      'GET /financeiro/cobrancas/c-1/historico/': [],
    })
    abrirComEndereco('/cobrancas/c-1')
    await userEvent.click(await screen.findByRole('button', { name: 'Questionar' }))
    await userEvent.type(screen.getByLabelText('Justificativa'), 'Já paguei')
    await irAPreferencias()
    await pergunta()
  })
})

describe('sair sem perguntar', () => {
  it('com o formulário intacto', async () => {
    simularApi(ROTAS)
    const endereco = abrirComEndereco('/gastos/novo')
    await descricao()
    await irAPreferencias()
    await waitFor(() => expect(endereco()).toBe('/preferencias'))
  })

  it('depois do envio que deu certo, que leva ao item criado', async () => {
    const { endereco } = await preencherGasto({ 'POST /financeiro/gastos/': [201, { id: 's-9' }] })
    await userEvent.click(screen.getByRole('button', { name: 'Enviar solicitação' }))
    await waitFor(() => expect(endereco()).toBe('/solicitacoes/s-9'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(fecharPergunta()).toBe(false)
  })

  it('mas o envio recusado continua com o que perder', async () => {
    await preencherGasto({ 'POST /financeiro/gastos/': erro(403, 'PERMISSION_DENIED') })
    await userEvent.click(screen.getByRole('button', { name: 'Enviar solicitação' }))
    await screen.findByText('Você não tem permissão para fazer isso.')
    await waitFor(() => expect(fecharPergunta()).toBe(true))
    await irAPreferencias()
    await pergunta()
  })

  it('durante o envio', async () => {
    await preencherGasto({ 'POST /financeiro/gastos/': [201, { id: 's-9' }] })
    const envio = segurar('POST /financeiro/gastos/')
    await userEvent.click(screen.getByRole('button', { name: 'Enviar solicitação' }))
    expect(fecharPergunta()).toBe(false)
    await act(async () => envio.soltar())
  })

  it('ao sair da conta', async () => {
    const { endereco } = await preencherGasto({ 'DELETE /acesso/sessao/': [204, null] })
    await userEvent.click(screen.getByRole('button', { name: 'Sair' }))
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
    expect(endereco()).toBe('/entrar')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(fecharPergunta()).toBe(false)
  })

  it('ao trocar o filtro, que não sai da página, nem ao buscar', async () => {
    simularApi({
      ...ROTAS,
      'GET /financeiro/categorias/?natureza=ENTRADA': [],
      'GET /financeiro/chaves-pix/': [],
      'GET /financeiro/pessoas/?finalidade=devedor': [{ id: 'p-1', nome: 'Ana' }],
      'GET /financeiro/cobrancas/?limite=20': VAZIA,
      'GET /financeiro/cobrancas/?situacao=PAGA&limite=20': VAZIA,
    })
    const endereco = abrirComEndereco('/cobrancas')
    const lote = within(await screen.findByRole('form', { name: 'Cobrança em lote' }))
    await userEvent.type(await lote.findByLabelText('Buscar pessoa'), 'ana')
    expect(fecharPergunta()).toBe(false)
    await userEvent.type(lote.getByLabelText('Descrição'), 'Taxa')
    await userEvent.selectOptions(screen.getByLabelText('Situação'), 'PAGA')
    await waitFor(() => expect(endereco()).toBe('/cobrancas?situacao=PAGA'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(lote.getByLabelText('Descrição')).toHaveValue('Taxa')
  })

  it('ao baixar um arquivo da API', async () => {
    await preencherGasto()
    const link = document.createElement('a')
    link.href = '/api/v1/comunicacao/documentos/d-1/arquivo/'
    link.addEventListener('click', (evento) => evento.preventDefault())
    document.body.append(link)
    link.click()
    expect(fecharPergunta()).toBe(false)
    link.remove()
  })
})

describe('sessão vencida com o formulário preenchido', () => {
  async function vencer(quemEntra: unknown) {
    const fim = erro(401, 'NOT_AUTHENTICATED')
    const { endereco } = await preencherGasto({
      'POST /financeiro/gastos/': fim,
      'POST /acesso/sessao/': { usuario: quemEntra },
    })
    await userEvent.click(screen.getByRole('button', { name: 'Enviar solicitação' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Entrar de novo' }))
    const entrar = within(await screen.findByRole('dialog', { name: 'Entrar de novo' }))
    await userEvent.type(entrar.getByLabelText('Senha'), 'uma-senha-comprida')
    await userEvent.click(entrar.getByRole('button', { name: 'Entrar' }))
    await waitFor(() => expect(screen.queryByText('A sua sessão acabou.')).not.toBeInTheDocument())
    return endereco
  }

  it('a mesma pessoa continua onde estava, ainda protegida', async () => {
    const endereco = await vencer(COMO_ADMIN['GET /acesso/sessao/'].usuario)
    expect(endereco()).toBe('/gastos/novo')
    expect(await descricao()).toHaveValue('Van para o jogo')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(fecharPergunta()).toBe(true)
  })

  it('outra pessoa vai ao Início sem pergunta, e nada da primeira fica', async () => {
    const endereco = await vencer({ ...DIRETOR, tem_cargo: true })
    await waitFor(() => expect(endereco()).toBe('/'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByDisplayValue('Van para o jogo')).not.toBeInTheDocument()
  })
})
