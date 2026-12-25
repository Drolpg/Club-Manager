import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { apiPostForm } from './api/client'
import { abrir } from './test/abrir'
import { ADMIN, SEM_GOOGLE, erro, simularApi, type Chamada } from './test/api'

// Num navegador que nunca abriu o site, o cookie CSRF só chega com a resposta da consulta da sessão (ADR-008).

const SESSAO = 'GET /acesso/sessao/'

function tirarCookie() {
  document.cookie = 'csrftoken=; max-age=0; path=/'
}

function entregarCookie() {
  document.cookie = 'csrftoken=da-api; path=/'
}

/** A API recusa a escrita sem o cookie, como a de verdade, e só o entrega na consulta da sessão. */
function navegadorLimpo(rotas: Record<string, unknown>) {
  const aceitas = Object.fromEntries(
    Object.entries(rotas).map(([rota, resposta]) => [
      rota,
      () => (document.cookie.includes('csrftoken=da-api') ? resposta : erro(403, 'CSRF_FAILED')),
    ]),
  )
  const chamadas = simularApi({ [SESSAO]: { usuario: null }, ...SEM_GOOGLE, ...aceitas })
  const responder = fetch
  let soltar = () => {}
  const presa = new Promise<void>((pronto) => (soltar = pronto))
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const daSessao = url.endsWith('/acesso/sessao/') && (init?.method ?? 'GET') === 'GET'
    const resposta = await responder(url, init)
    if (daSessao) {
      await presa
      entregarCookie()
    }
    return resposta
  })
  return { chamadas, soltar }
}

const escritas = (chamadas: Chamada[]) => chamadas.filter((c) => c.metodo !== 'GET')

beforeEach(tirarCookie)
afterEach(() => vi.unstubAllGlobals())

describe('navegador que nunca abriu o site', () => {
  it('o convite espera o cookie e abre o cadastro', async () => {
    const { chamadas, soltar } = navegadorLimpo({ 'POST /acesso/convites/consultar/': [204, null] })
    abrir('/convite/abc')
    await waitFor(() => expect(chamadas.length).toBeGreaterThan(0))
    expect(escritas(chamadas)).toHaveLength(0)
    soltar()
    expect(await screen.findByLabelText('Nome de usuário')).toBeInTheDocument()
    expect(escritas(chamadas)).toHaveLength(1)
    expect(escritas(chamadas)[0].cabecalhos['X-CSRFToken']).toBe('da-api')
    // Aproveita a consulta que o site já fez ao abrir: outra traria um cookie diferente no meio do envio.
    expect(chamadas.filter((c) => c.metodo === 'GET' && c.caminho === '/acesso/sessao/')).toHaveLength(1)
  })

  it('a verificação de e-mail espera o cookie', async () => {
    const { soltar } = navegadorLimpo({ 'POST /acesso/verificacoes/': [204, null] })
    abrir('/verificar/abc')
    soltar()
    expect(await screen.findByText(/E-mail verificado/)).toBeInTheDocument()
  })

  it('redefinir a senha espera o cookie', async () => {
    const { soltar } = navegadorLimpo({ 'POST /acesso/senhas/redefinir/': [204, null] })
    abrir('/redefinir-senha/id.token')
    await userEvent.type(await screen.findByLabelText('Nova senha'), 'outra-senha-comprida')
    await userEvent.click(screen.getByRole('button', { name: 'Trocar a senha' }))
    soltar()
    expect(await screen.findByText(/Senha trocada/)).toBeInTheDocument()
  })

  it('esqueci a senha espera o cookie', async () => {
    const { chamadas, soltar } = navegadorLimpo({ 'POST /acesso/senhas/recuperar/': [204, null] })
    abrir('/recuperar-senha')
    await userEvent.type(await screen.findByLabelText('E-mail'), 'bia@exemplo.com')
    await userEvent.click(screen.getByRole('button', { name: 'Enviar instruções' }))
    soltar()
    expect(await screen.findByText(/enviamos as instruções/)).toBeInTheDocument()
    expect(escritas(chamadas)[0].cabecalhos['X-CSRFToken']).toBe('da-api')
  })

  it('entrar espera o cookie', async () => {
    const { chamadas, soltar } = navegadorLimpo({ 'POST /acesso/sessao/': { usuario: ADMIN } })
    abrir('/entrar')
    await userEvent.type(await screen.findByLabelText('Nome de usuário ou e-mail'), 'ana')
    await userEvent.type(screen.getByLabelText('Senha'), 'uma-senha-comprida')
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    soltar()
    expect(await screen.findByRole('button', { name: 'Sair' })).toBeInTheDocument()
    expect(escritas(chamadas)[0].cabecalhos['X-CSRFToken']).toBe('da-api')
  })

  it('o envio com arquivo também espera, e consulta a sessão se ninguém consultou', async () => {
    const { chamadas, soltar } = navegadorLimpo({ 'POST /arquivos/': [201, { id: 'a' }] })
    soltar()
    expect(await apiPostForm('/arquivos/', new FormData())).toEqual({ id: 'a' })
    expect(chamadas.map((c) => c.caminho)).toEqual(['/acesso/sessao/', '/arquivos/'])
  })

  it('se a consulta da sessão falha, o convite não é dado como inválido e a nova tentativa funciona', async () => {
    let semRede = true
    simularApi({
      ...SEM_GOOGLE,
      [SESSAO]: () => {
        if (semRede) throw new TypeError('Failed to fetch')
        entregarCookie()
        return { usuario: null }
      },
      'POST /acesso/convites/consultar/': [204, null],
    })
    abrir('/convite/abc')
    const tentar = await screen.findByRole('button', { name: 'Tentar de novo' })
    expect(screen.queryByText(/inválido/)).not.toBeInTheDocument()
    semRede = false
    await userEvent.click(tentar)
    expect(await screen.findByLabelText('Nome de usuário')).toBeInTheDocument()
  })

  it('sem o cookie, esqueci a senha não diz que o pedido foi enviado', async () => {
    simularApi({
      ...SEM_GOOGLE,
      [SESSAO]: { usuario: null },
      'POST /acesso/senhas/recuperar/': erro(403, 'CSRF_FAILED'),
    })
    abrir('/recuperar-senha')
    await userEvent.type(await screen.findByLabelText('E-mail'), 'bia@exemplo.com')
    await userEvent.click(screen.getByRole('button', { name: 'Enviar instruções' }))
    expect(await screen.findByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument()
    expect(screen.queryByText(/enviamos as instruções/)).not.toBeInTheDocument()
  })
})
