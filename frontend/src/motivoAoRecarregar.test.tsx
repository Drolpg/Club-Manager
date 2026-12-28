import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CANAL_DA_SESSAO, recarregarNoInicio } from './entreAbas'
import { abrir } from './test/abrir'
import { DIRETOR, erro, simularApi } from './test/api'
import { COMO_ADMIN } from './test/dados'
import { segurar } from './test/segurar'

// RF-183: a sessão acaba em outro lugar, e quem recarrega a página também precisa saber por que está na tela
// de entrar. Recarregar é desmontar o site e abri-lo de novo, na mesma aba.

vi.mock('./entreAbas', async (original) => ({
  ...(await original<typeof import('./entreAbas')>()),
  recarregarNoInicio: vi.fn(),
}))

const MENSAGEM = /A sua sessão foi encerrada\. Entre de novo/
const SESSAO = 'GET /acesso/sessao/'
const PAGINA = '/preferencias'

const cair = () => {
  throw new TypeError('Failed to fetch')
}

/** O site com a pessoa dentro. `estado.sessao` é o que a API responde a "quem está logado". */
async function comSessao(extras: Record<string, unknown> = {}) {
  const estado: { sessao: unknown } = { sessao: { usuario: DIRETOR } }
  const responder = () => (typeof estado.sessao === 'function' ? estado.sessao() : estado.sessao)
  simularApi({
    ...COMO_ADMIN,
    'GET /notificacoes/preferencias/': { aviso_na_tela: true, email_informativos: true },
    ...extras,
    [SESSAO]: responder,
  })
  const pagina = abrir(PAGINA)
  await screen.findByRole('button', { name: 'Sair' })
  return { estado, pagina }
}

const telaDeEntrar = () => screen.findByRole('heading', { name: 'Entrar' })
const respirar = () => act(async () => new Promise((pronto) => setTimeout(pronto, 50)))

async function outraAbaSaiu() {
  const outraAba = new BroadcastChannel(CANAL_DA_SESSAO)
  await act(async () => {
    outraAba.postMessage('saiu')
    await new Promise((pronto) => setTimeout(pronto, 50))
  })
  outraAba.close()
}

beforeEach(() => vi.mocked(recarregarNoInicio).mockClear())
afterEach(() => {
  vi.unstubAllGlobals()
  sessionStorage.clear()
})

describe('quem recarrega depois de a sessão acabar em outro lugar', () => {
  it.each([
    ['sem ninguém na resposta', { usuario: null }],
    ['com o 401', erro(401, 'NOT_AUTHENTICATED')],
  ])('%s, a tela de entrar diz por quê, uma vez', async (_como, sessao) => {
    const { estado, pagina } = await comSessao()
    estado.sessao = sessao
    pagina.unmount()

    const recarregada = abrir(PAGINA)
    expect(await screen.findByText(MENSAGEM)).toHaveAttribute('role', 'status')

    recarregada.unmount()
    abrir('/entrar')
    await telaDeEntrar()
    await respirar()
    expect(screen.queryByText(MENSAGEM)).not.toBeInTheDocument()
  })

  it('na própria tela de entrar, também diz', async () => {
    const { estado, pagina } = await comSessao()
    estado.sessao = { usuario: null }
    pagina.unmount()
    abrir('/entrar')
    expect(await screen.findByText(MENSAGEM)).toBeInTheDocument()
  })

  it('sem resposta da API, espera saber para dizer', async () => {
    const { estado, pagina } = await comSessao()
    estado.sessao = cair
    pagina.unmount()
    abrir(PAGINA)
    const tentar = await screen.findByRole('button', { name: 'Tentar de novo' })
    expect(screen.queryByText(MENSAGEM)).not.toBeInTheDocument()
    estado.sessao = { usuario: null }
    await userEvent.click(tentar)
    expect(await screen.findByText(MENSAGEM)).toBeInTheDocument()
  })

  it('o navegador guarda só um sinal, e nada de quem estava logado', async () => {
    const { estado, pagina } = await comSessao()
    const guardado = () => JSON.stringify([{ ...sessionStorage }, { ...localStorage }])
    const comASessao = guardado()
    estado.sessao = { usuario: null }
    pagina.unmount()
    abrir(PAGINA)
    await screen.findByText(MENSAGEM)
    expect(comASessao).toBe('[{"club-manager:sessao":"aberta"},{}]')
    // A mensagem aparece antes de o efeito da tela apagar o sinal.
    await waitFor(() => expect(guardado()).toBe('[{},{}]'))
  })
})

describe('quem não vê a mensagem ao recarregar', () => {
  it('quem nunca entrou', async () => {
    simularApi({ ...COMO_ADMIN, [SESSAO]: { usuario: null } })
    abrir(PAGINA).unmount()
    abrir(PAGINA)
    await telaDeEntrar()
    await respirar()
    expect(screen.queryByText(MENSAGEM)).not.toBeInTheDocument()
  })

  it('quem saiu nesta aba', async () => {
    const { estado, pagina } = await comSessao({ 'DELETE /acesso/sessao/': [204, null] })
    await userEvent.click(screen.getByRole('button', { name: 'Sair' }))
    await telaDeEntrar()
    expect(screen.queryByText(MENSAGEM)).not.toBeInTheDocument()
    estado.sessao = { usuario: null }
    pagina.unmount()
    abrir(PAGINA)
    await telaDeEntrar()
    await respirar()
    expect(screen.queryByText(MENSAGEM)).not.toBeInTheDocument()
  })

  it('quem saiu em outra aba', async () => {
    const { estado, pagina } = await comSessao()
    estado.sessao = { usuario: null }
    await outraAbaSaiu()
    expect(recarregarNoInicio).toHaveBeenCalledTimes(1)
    pagina.unmount()
    abrir('/')
    await telaDeEntrar()
    await respirar()
    expect(screen.queryByText(MENSAGEM)).not.toBeInTheDocument()
  })

  it('quem saiu em outra aba com esta ainda abrindo', async () => {
    const { estado, pagina } = await comSessao()
    pagina.unmount()
    const consulta = segurar(SESSAO)
    abrir(PAGINA)
    estado.sessao = { usuario: null }
    await outraAbaSaiu()
    consulta.soltar()
    await telaDeEntrar()
    await respirar()
    expect(screen.queryByText(MENSAGEM)).not.toBeInTheDocument()
  })
})
