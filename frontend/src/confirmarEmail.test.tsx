import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { destinoInterno } from './destino'
import { recarregarNoInicio } from './entreAbas'
import { abrir } from './test/abrir'
import { DIRETOR, SEM_GOOGLE, erro, simularApi, type Chamada } from './test/api'
import { COMO_ADMIN } from './test/dados'
import { abrirComEndereco } from './test/navegar'
import { segurar } from './test/segurar'

// RF-183 e RN-041: a pessoa vê o endereço novo antes de digitar a senha, e só com ela a troca se conclui.

vi.mock('./entreAbas', async (original) => ({
  ...(await original<typeof import('./entreAbas')>()),
  recarregarNoInicio: vi.fn(),
}))

const TOKEN = '0190a0b0:1vXyZ:assinatura'
const LINK = `/confirmar-email/${TOKEN}`
const CONSULTAR = 'POST /acesso/trocas-de-email/consultar/'
const CONFIRMAR = 'POST /acesso/trocas-de-email/confirmar/'
const NOVO = 'bia@novo.com'
const SEM_SESSAO = { 'GET /acesso/sessao/': { usuario: null }, ...SEM_GOOGLE }
const TROCA = { exige_senha: true, email_novo: NOVO }
const ABERTA = { [CONSULTAR]: TROCA }
const SENHA = 'correta-bateria-grampo'
const INVALIDO = 'Este link é inválido ou venceu.'

const cair = () => {
  throw new TypeError('Failed to fetch')
}
const confirmacoes = (chamadas: Chamada[]) =>
  chamadas.filter((c) => c.caminho === '/acesso/trocas-de-email/confirmar/')

beforeEach(() => {
  document.title = 'Club Manager'
  vi.mocked(recarregarNoInicio).mockClear()
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  sessionStorage.clear()
})

async function confirmar(senha = SENHA) {
  await userEvent.type(await screen.findByLabelText('Senha da conta'), senha)
  await userEvent.click(screen.getByRole('button', { name: 'Trocar o e-mail' }))
}

describe('antes da senha', () => {
  it('mostra o endereço novo antes do campo, e o leitor de tela o lê com ele', async () => {
    const chamadas = simularApi({ ...SEM_SESSAO, ...ABERTA })
    abrir(LINK)
    const campo = await screen.findByLabelText('Senha da conta')
    const endereco = screen.getByText(NOVO, { selector: 'strong' })
    expect(endereco.compareDocumentPosition(campo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(campo).toHaveAccessibleDescription(/bia@novo\.com/)
    expect(campo).toHaveAttribute('type', 'password')
    expect(screen.getByText(/Só continue se este endereço é seu/)).toBeInTheDocument()
    expect(chamadas.find((c) => c.metodo === 'POST')?.corpo).toEqual({ token: TOKEN })
    expect(confirmacoes(chamadas)).toHaveLength(0)
  })

  it('enquanto confere o link, não pede a senha', async () => {
    simularApi({ ...SEM_SESSAO, ...ABERTA })
    const { soltar } = segurar(CONSULTAR)
    abrir(LINK)
    expect(await screen.findByText('Conferindo o link…')).toHaveAttribute('role', 'status')
    expect(screen.queryByLabelText('Senha da conta')).not.toBeInTheDocument()
    soltar()
    expect(await screen.findByLabelText('Senha da conta')).toBeInTheDocument()
  })

  it('no pedido feito no servidor, não há senha a pedir', async () => {
    const chamadas = simularApi({
      ...SEM_SESSAO,
      [CONSULTAR]: { ...TROCA, exige_senha: false },
      [CONFIRMAR]: [204, null],
    })
    abrir(LINK)
    const botao = await screen.findByRole('button', { name: 'Trocar o e-mail' })
    expect(screen.queryByLabelText('Senha da conta')).not.toBeInTheDocument()
    await userEvent.click(botao)
    expect(await screen.findByText(/E-mail trocado/)).toBeInTheDocument()
    expect(confirmacoes(chamadas)[0].corpo).toEqual({ token: TOKEN })
  })

  it('quem não lembra a senha acha o caminho', async () => {
    simularApi({ ...SEM_SESSAO, ...ABERTA })
    abrir(LINK)
    expect(await screen.findByRole('link', { name: 'Esqueci a senha' })).toHaveAttribute(
      'href',
      '/recuperar-senha',
    )
  })
})

describe('a troca concluída', () => {
  it('diz o endereço, avisa que as sessões acabaram e leva a entrar', async () => {
    const chamadas = simularApi({ ...SEM_SESSAO, ...ABERTA, [CONFIRMAR]: [204, null] })
    abrir(LINK)
    await confirmar()
    const fim = await screen.findByText(/E-mail trocado/)
    expect(fim).toHaveTextContent('A conta agora usa bia@novo.com.')
    expect(screen.getByText(/foi encerrada em todos os aparelhos, no site e no aplicativo/)).toBeInTheDocument()
    expect(document.activeElement).not.toBe(document.body)
    expect(document.activeElement).toContainElement(fim)
    expect(confirmacoes(chamadas)[0].corpo).toEqual({ token: TOKEN, senha: SENHA })
    await userEvent.click(screen.getByRole('link', { name: 'Entrar' }))
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
  })

  it('tira o token do endereço, que até ali ainda deixa recarregar a página', async () => {
    simularApi({ ...SEM_SESSAO, ...ABERTA, [CONFIRMAR]: [204, null] })
    const endereco = abrirComEndereco(LINK)
    await screen.findByLabelText('Senha da conta')
    expect(endereco()).toBe(LINK)
    await confirmar()
    await screen.findByText(/E-mail trocado/)
    await waitFor(() => expect(endereco()).toBe('/confirmar-email'))
    expect(window.location.href).not.toContain('assinatura')
    expect(JSON.stringify(window.history.state)).not.toContain('assinatura')
  })

  it('quem estava logado neste navegador deixa de estar', async () => {
    let usuario: unknown = DIRETOR
    simularApi({
      ...COMO_ADMIN,
      ...ABERTA,
      'GET /acesso/sessao/': () => ({ usuario }),
      [CONFIRMAR]: () => {
        usuario = null
        return [204, null]
      },
    })
    const endereco = abrirComEndereco(LINK)
    await confirmar()
    await userEvent.click(await screen.findByRole('link', { name: 'Entrar' }))
    expect(await screen.findByLabelText('Nome de usuário ou e-mail')).toHaveValue('')
    expect(endereco()).toBe('/entrar')
    // A aba já sabe que a sessão acabou: voltar a ela não recarrega o site.
    await act(async () => void fireEvent(window, new Event('focus')))
    expect(recarregarNoInicio).not.toHaveBeenCalled()
  })
})

describe('recusas', () => {
  it.each([
    ['o link inválido', erro(400, 'LINK_INVALIDO')],
    ['um token fora do formato', erro(400, 'VALIDATION_ERROR', 'x', { token: ['Muito longo.'] })],
  ])('na consulta, %s encerra a tela e tira o token do endereço', async (_caso, resposta) => {
    simularApi({ ...SEM_SESSAO, [CONSULTAR]: resposta })
    const endereco = abrirComEndereco(LINK)
    expect(await screen.findByRole('alert')).toHaveTextContent(INVALIDO)
    expect(screen.getByText(/peça outra troca ao administrador do clube/)).toBeInTheDocument()
    expect(screen.queryByLabelText('Senha da conta')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).not.toBeInTheDocument()
    await waitFor(() => expect(endereco()).toBe('/confirmar-email'))
  })

  it.each([
    ['a rede cai', cair, /Não foi possível falar com o servidor/],
    ['há tentativas demais', () => erro(429, 'MUITAS_TENTATIVAS'), /Muitas tentativas/],
    ['a API falha', () => erro(503, 'INDISPONIVEL'), /indisponível no momento/],
  ])('na consulta, se %s, dá para tentar de novo', async (_caso, recusar, texto) => {
    let falha = true
    simularApi({ ...SEM_SESSAO, [CONSULTAR]: () => (falha ? recusar() : TROCA) })
    const endereco = abrirComEndereco(LINK)
    expect(await screen.findByRole('alert')).toHaveTextContent(texto)
    expect(endereco()).toBe(LINK)
    falha = false
    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByLabelText('Senha da conta')).toBeInTheDocument()
  })

  it('a senha errada volta ao campo, que recebe o foco, sem perder o link', async () => {
    const recusa = 'Senha incorreta. Se você não lembra dela, use “Esqueci a senha” e abra este link de novo.'
    simularApi({
      ...SEM_SESSAO,
      ...ABERTA,
      [CONFIRMAR]: erro(400, 'VALIDATION_ERROR', 'x', { senha: [recusa] }),
    })
    const endereco = abrirComEndereco(LINK)
    await confirmar('errada')
    expect(await screen.findByText(recusa)).toBeInTheDocument()
    const campo = screen.getByLabelText('Senha da conta')
    expect(campo).toBeInvalid()
    expect(campo).toHaveAccessibleDescription(/Senha incorreta/)
    await waitFor(() => expect(campo).toHaveFocus())
    expect(endereco()).toBe(LINK)
  })

  it.each([
    ['senhas demais', erro(429, 'MUITAS_TENTATIVAS'), /Muitas tentativas/],
    ['a API fora', erro(503, 'INDISPONIVEL'), /indisponível no momento/],
    ['a página velha', erro(403, 'CSRF_FAILED'), /Recarregue/],
    ['a rede caída', cair, /a troca pode ter sido feita/],
  ])('com %s, a pessoa continua no formulário', async (_caso, resposta, texto) => {
    simularApi({ ...SEM_SESSAO, ...ABERTA, [CONFIRMAR]: resposta })
    abrir(LINK)
    await confirmar()
    expect(await screen.findByRole('alert')).toHaveTextContent(texto)
    expect(screen.getByLabelText('Senha da conta')).toHaveValue(SENHA)
    expect(screen.getByRole('button', { name: 'Trocar o e-mail' })).toBeEnabled()
  })

  it('o link que deixou de valer no meio do caminho encerra a tela', async () => {
    simularApi({ ...SEM_SESSAO, ...ABERTA, [CONFIRMAR]: erro(400, 'LINK_INVALIDO') })
    abrir(LINK)
    await confirmar()
    expect(await screen.findByRole('alert')).toHaveTextContent(INVALIDO)
    expect(screen.queryByLabelText('Senha da conta')).not.toBeInTheDocument()
  })

  it('o e-mail que outra conta passou a usar cancela a troca', async () => {
    simularApi({ ...SEM_SESSAO, ...ABERTA, [CONFIRMAR]: erro(409, 'EMAIL_EM_USO') })
    abrir(LINK)
    await confirmar()
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Outra conta passou a usar este e-mail. A troca foi cancelada, e nada mudou na sua conta.',
    )
    expect(screen.queryByLabelText('Senha da conta')).not.toBeInTheDocument()
  })

  it('sem o token, diz para abrir o link do e-mail e não pergunta nada à API', async () => {
    const chamadas = simularApi(SEM_SESSAO)
    abrir('/confirmar-email')
    expect(await screen.findByText(/Abra o link que enviamos ao e-mail novo/)).toBeInTheDocument()
    expect(chamadas.some((c) => c.metodo === 'POST')).toBe(false)
  })
})

describe('o token e a senha', () => {
  it('não vão para o título, o texto, o console nem o que o navegador guarda', async () => {
    const escritas = (['log', 'info', 'warn', 'error', 'debug'] as const).map((nivel) =>
      vi.spyOn(console, nivel).mockImplementation(() => undefined),
    )
    let recusar = true
    simularApi({
      ...SEM_SESSAO,
      ...ABERTA,
      [CONFIRMAR]: () => (recusar ? erro(503, 'INDISPONIVEL') : [204, null]),
    })
    abrir(LINK)
    await confirmar()
    await screen.findByRole('alert')
    recusar = false
    await userEvent.click(screen.getByRole('button', { name: 'Trocar o e-mail' }))
    await screen.findByText(/E-mail trocado/)
    const visto = [
      document.title,
      document.body.textContent,
      JSON.stringify(escritas.flatMap((escrita) => escrita.mock.calls)),
      JSON.stringify({ ...localStorage, ...sessionStorage }),
    ].join(' ')
    expect(visto).not.toContain('assinatura')
    expect(visto).not.toContain(SENHA)
  })

  it('o link não serve de destino depois de entrar', () => {
    expect(destinoInterno(LINK)).toBe('/')
  })
})

describe('quem teve a sessão encerrada', () => {
  const MENSAGEM = /A sua sessão foi encerrada\. Entre de novo/

  it('ao voltar à aba, a tela de entrar diz por quê, uma vez', async () => {
    let usuario: unknown = DIRETOR
    simularApi({ ...COMO_ADMIN, 'GET /acesso/sessao/': () => ({ usuario }) })
    const primeira = abrir('/preferencias')
    await screen.findByRole('button', { name: 'Sair' })
    usuario = null
    await act(async () => void fireEvent(window, new Event('focus')))
    await waitFor(() => expect(recarregarNoInicio).toHaveBeenCalledTimes(1))

    // O site abre de novo, no Início, que leva à tela de entrar.
    primeira.unmount()
    const segunda = abrir('/')
    const mensagem = await screen.findByText(MENSAGEM)
    expect(mensagem).toHaveTextContent('Se o seu e-mail foi trocado, use o novo ou o seu nome de usuário.')
    expect(mensagem).toHaveAttribute('role', 'status')
    segunda.unmount()
    abrir('/entrar')
    await screen.findByRole('heading', { name: 'Entrar' })
    expect(screen.queryByText(MENSAGEM)).not.toBeInTheDocument()
  })

  it('quem abre o site sem ter entrado não vê a mensagem', async () => {
    simularApi(SEM_SESSAO)
    abrir('/entrar')
    await screen.findByRole('heading', { name: 'Entrar' })
    expect(screen.queryByText(MENSAGEM)).not.toBeInTheDocument()
  })

  it('com a tela aberta, o diálogo de entrar de novo fala do e-mail trocado', async () => {
    simularApi({ ...COMO_ADMIN, 'GET /acesso/usuarios/': erro(401, 'NOT_AUTHENTICATED') })
    abrir('/admin/usuarios')
    await userEvent.click(await screen.findByRole('button', { name: 'Entrar de novo' }))
    expect(screen.getByLabelText('Nome de usuário ou e-mail')).toHaveAccessibleDescription(
      'Se o seu e-mail foi trocado, use o novo ou o seu nome de usuário.',
    )
  })
})
