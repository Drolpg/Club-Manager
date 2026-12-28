import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MARCA_PADRAO_NEUTRA } from './api/marca'
import { DIRETOR, erro, simularApi, type Chamada } from './test/api'
import { COMO_ADMIN } from './test/dados'
import { abrirComEndereco } from './test/navegar'
import { segurar } from './test/segurar'

// RF-011: só a API diz que não há sessão. Rede fora ou erro do servidor não prova que a pessoa saiu.

const SESSAO = 'GET /acesso/sessao/'
const PREFERENCIAS = { 'GET /notificacoes/preferencias/': { aviso_na_tela: true, email_informativos: true } }
const SEM_REDE = 'Não foi possível falar com o servidor. Confira a sua conexão.'

function semRede(): never {
  throw new TypeError('Failed to fetch')
}

afterEach(() => vi.unstubAllGlobals())

describe('a consulta da sessão sem resposta', () => {
  it.each([
    ['a rede cai', semRede],
    ['o servidor falha', () => erro(500, 'INTERNAL_ERROR')],
    ['o servidor está fora', () => [503, 'fora do ar']],
    ['um proxy recusa', () => [401, 'sem envelope']],
    ['vem outra coisa no lugar', () => [200, null]],
  ])('quando %s, oferece tentar de novo e não leva a Entrar', async (_quando, falha) => {
    let falhar = true
    simularApi({
      ...COMO_ADMIN,
      ...PREFERENCIAS,
      [SESSAO]: () => (falhar ? falha() : { usuario: DIRETOR }),
    })
    const endereco = abrirComEndereco('/preferencias')

    const tentar = await screen.findByRole('button', { name: 'Tentar de novo' })
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(endereco()).toBe('/preferencias')
    expect(screen.queryByRole('heading', { name: 'Entrar' })).not.toBeInTheDocument()
    expect(screen.queryByText(/sessão acabou|você saiu/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Olá/)).not.toBeInTheDocument()

    falhar = false
    await userEvent.click(tentar)

    expect(await screen.findByLabelText('Aviso na tela')).toBeInTheDocument()
    expect(endereco()).toBe('/preferencias')
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).not.toBeInTheDocument()
  })

  it('diz que o problema é a conexão, e a nova tentativa que falha repete o aviso', async () => {
    const chamadas = simularApi({ ...COMO_ADMIN, [SESSAO]: semRede })
    abrirComEndereco('/')
    expect(await screen.findByText(SEM_REDE)).toBeInTheDocument()
    const antes = chamadas.filter((c) => c.caminho === '/acesso/sessao/').length

    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))

    await waitFor(() =>
      expect(chamadas.filter((c) => c.caminho === '/acesso/sessao/').length).toBe(antes + 1),
    )
    expect(await screen.findByText(SEM_REDE)).toBeInTheDocument()
  })

  it.each([
    ['sem usuário', { usuario: null }],
    ['401 da API', erro(401, 'NOT_AUTHENTICATED')],
  ])('a API que diz não haver sessão (%s) leva a Entrar', async (_caso, resposta) => {
    simularApi({ ...COMO_ADMIN, [SESSAO]: resposta })
    const endereco = abrirComEndereco('/preferencias')
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
    expect(endereco()).toBe('/entrar')
  })

  it.each(['/admin/convites', '/admin/marca', '/solicitacoes'])('vale também em %s', async (caminho) => {
    simularApi({ ...COMO_ADMIN, [SESSAO]: semRede })
    const endereco = abrirComEndereco(caminho)
    expect(await screen.findByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument()
    expect(endereco()).toBe(caminho)
  })

  it('não impede entrar pela tela de Entrar', async () => {
    simularApi({
      ...COMO_ADMIN,
      ...PREFERENCIAS,
      [SESSAO]: semRede,
      'POST /acesso/sessao/': { usuario: DIRETOR },
    })
    abrirComEndereco('/entrar')
    await userEvent.type(await screen.findByLabelText('Nome de usuário ou e-mail'), 'bia')
    await userEvent.type(screen.getByLabelText('Senha'), 'uma-senha-comprida')
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByRole('heading', { name: 'Olá, Bia Diretora.' })).toBeInTheDocument()
  })
})

describe('a resposta atrasada da sessão', () => {
  it('não tira quem entrou enquanto ela não chegava', async () => {
    simularApi({
      ...COMO_ADMIN,
      [SESSAO]: { usuario: null },
      'POST /acesso/sessao/': { usuario: DIRETOR },
    })
    const consulta = segurar(SESSAO)
    abrirComEndereco('/entrar')
    await userEvent.type(await screen.findByLabelText('Nome de usuário ou e-mail'), 'bia')
    await userEvent.type(screen.getByLabelText('Senha'), 'uma-senha-comprida')
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    await screen.findByRole('heading', { name: 'Olá, Bia Diretora.' })

    await act(async () => {
      consulta.soltar()
      await new Promise((ok) => setTimeout(ok, 50))
    })

    expect(screen.getByRole('heading', { name: 'Olá, Bia Diretora.' })).toBeInTheDocument()
  })
})

describe('as permissões que não vieram', () => {
  const COM_CARGO = { ...DIRETOR, tem_cargo: true }
  const MINHAS = 'GET /permissoes/minhas/'
  const comPermissao = (codigo: string) => ({
    cargo: { id: 'c-1', nome: 'Diretor' },
    setores: [],
    permissoes: [{ codigo, nome: codigo, descricao: '', origens: [] }],
  })

  it.each([
    ['/admin/convites', 'convites.gerenciar', 'Convites'],
    ['/admin/marca', 'marca.gerenciar', 'Personalização da marca'],
  ])('em %s, oferecem tentar de novo em vez de mandar ao Início', async (caminho, codigo, titulo) => {
    let falhar = true
    simularApi({
      ...COMO_ADMIN,
      [SESSAO]: { usuario: COM_CARGO },
      [MINHAS]: () => (falhar ? erro(500, 'INTERNAL_ERROR') : comPermissao(codigo)),
      'GET /acesso/convites/': [],
      'GET /marca/historico/?limite=20': { itens: [], tem_mais: false },
    })
    const endereco = abrirComEndereco(caminho)
    const tentar = await screen.findByRole('button', { name: 'Tentar de novo' })
    expect(endereco()).toBe(caminho)
    falhar = false
    await userEvent.click(tentar)
    expect(await screen.findByRole('heading', { name: titulo })).toBeInTheDocument()
  })

  it('quem não tem a permissão continua indo ao Início', async () => {
    simularApi({
      ...COMO_ADMIN,
      [SESSAO]: { usuario: COM_CARGO },
      [MINHAS]: comPermissao('eventos.propor'),
    })
    const endereco = abrirComEndereco('/admin/convites')
    await waitFor(() => expect(endereco()).toBe('/'))
  })
})

describe('a marca do clube depois da queda', () => {
  const MARCA = 'GET /marca/'
  const DO_CLUBE = { ...MARCA_PADRAO_NEUTRA, nome_do_clube: 'Clube do Bairro' }
  const lidas = (chamadas: Chamada[]) => chamadas.filter((c) => c.caminho === '/marca/').length
  const gravacoes = (chamadas: Chamada[]) => chamadas.filter((c) => c.metodo !== 'GET')

  afterEach(() => {
    document.title = 'Club Manager'
  })

  it.each([
    ['a queda', semRede],
    ['o 503', () => [503, 'fora do ar']],
  ])('volta com "Tentar de novo" depois de %s, sem gravar nada', async (_quando, falha) => {
    let falhar = true
    const chamadas = simularApi({
      ...COMO_ADMIN,
      ...PREFERENCIAS,
      [SESSAO]: () => (falhar ? falha() : { usuario: DIRETOR }),
      [MARCA]: () => (falhar ? falha() : DO_CLUBE),
    })
    abrirComEndereco('/preferencias')
    const tentar = await screen.findByRole('button', { name: 'Tentar de novo' })
    expect(document.title).toBe('Club Manager')

    falhar = false
    await userEvent.click(tentar)

    expect(await screen.findByLabelText('Aviso na tela')).toBeInTheDocument()
    await waitFor(() => expect(document.title).toBe('Clube do Bairro'))
    expect(screen.getAllByText('Clube do Bairro').length).toBeGreaterThan(0)
    expect(gravacoes(chamadas)).toEqual([])
  })

  it('volta também quando o que faltava eram as permissões', async () => {
    let falhar = true
    simularApi({
      ...COMO_ADMIN,
      [SESSAO]: { usuario: { ...DIRETOR, tem_cargo: true } },
      'GET /permissoes/minhas/': () =>
        falhar ? erro(500, 'INTERNAL_ERROR') : { cargo: null, setores: [], permissoes: [] },
      [MARCA]: () => (falhar ? erro(500, 'INTERNAL_ERROR') : DO_CLUBE),
    })
    abrirComEndereco('/admin/convites')
    const tentar = await screen.findByRole('button', { name: 'Tentar de novo' })
    falhar = false
    await userEvent.click(tentar)
    await waitFor(() => expect(document.title).toBe('Clube do Bairro'))
  })

  it('a que já tinha chegado não é pedida de novo', async () => {
    let falhar = true
    const chamadas = simularApi({
      ...COMO_ADMIN,
      ...PREFERENCIAS,
      [SESSAO]: () => (falhar ? semRede() : { usuario: DIRETOR }),
      [MARCA]: DO_CLUBE,
    })
    abrirComEndereco('/preferencias')
    await waitFor(() => expect(document.title).toBe('Clube do Bairro'))
    const antes = lidas(chamadas)
    falhar = false
    await userEvent.click(await screen.findByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByLabelText('Aviso na tela')).toBeInTheDocument()
    expect(lidas(chamadas)).toBe(antes)
  })

  it('se ela falha outra vez, a tela da marca segue sem oferecer salvar a neutra', async () => {
    let falhar = true
    const chamadas = simularApi({
      ...COMO_ADMIN,
      [SESSAO]: () => (falhar ? semRede() : COMO_ADMIN[SESSAO]),
      [MARCA]: semRede,
      'GET /marca/historico/?limite=20': { itens: [], tem_mais: false },
    })
    abrirComEndereco('/admin/marca')
    const tentar = await screen.findByRole('button', { name: 'Tentar de novo' })
    const antes = lidas(chamadas)
    falhar = false
    await userEvent.click(tentar)
    await screen.findByRole('heading', { name: 'Personalização da marca' })
    await waitFor(() => expect(lidas(chamadas)).toBe(antes + 1))
    expect(await screen.findByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Salvar identidade' })).not.toBeInTheDocument()
    expect(gravacoes(chamadas)).toEqual([])
  })
})
