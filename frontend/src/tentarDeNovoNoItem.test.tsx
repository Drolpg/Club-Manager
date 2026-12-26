import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { erro, simularApi } from './test/api'
import { COMO_ADMIN, detalheDaCobranca } from './test/dados'
import { abrirComEndereco } from './test/navegar'

// A primeira carga de um item que cai oferece tentar de novo, no mesmo endereço. O que a API nega, não.

const SEM_REDE = 'Não foi possível falar com o servidor. Confira a sua conexão.'

const TELAS: [string, string, string][] = [
  ['solicitação', '/solicitacoes/x-1', 'GET /aprovacoes/solicitacoes/x-1/'],
  ['cobrança', '/cobrancas/x-1', 'GET /financeiro/cobrancas/x-1/'],
  ['entrada', '/entradas/x-1', 'GET /financeiro/entradas/x-1/'],
  ['saída', '/saidas/x-1', 'GET /financeiro/saidas/x-1/'],
  ['comunicado', '/feed/x-1', 'GET /comunicacao/comunicados/x-1/'],
  ['documento', '/documentos/x-1', 'GET /comunicacao/documentos/x-1/'],
  ['evento', '/eventos/x-1', 'GET /eventos/x-1/'],
  ['edição do comunicado', '/feed/x-1/editar', 'GET /comunicacao/comunicados/x-1/'],
  ['edição do evento', '/eventos/x-1/editar', 'GET /eventos/x-1/'],
  ['perfil', '/perfil', 'GET /relatorios/perfil/'],
  ['preferências', '/preferencias', 'GET /notificacoes/preferencias/'],
  ['usuário', '/admin/usuarios/x-1', 'GET /permissoes/usuarios/x-1/'],
]

/** O resto da tela responde vazio: só o item é que falha. */
const VAZIAS = Object.fromEntries(
  [
    'GET /aprovacoes/solicitacoes/x-1/historico/',
    'GET /financeiro/cobrancas/x-1/historico/',
    'GET /financeiro/entradas/x-1/historico/',
    'GET /financeiro/saidas/x-1/historico/',
    'GET /eventos/x-1/historico/',
    'GET /permissoes/cargos/',
    'GET /permissoes/setores/',
    'GET /permissoes/concessoes/',
    'GET /acesso/usuarios/',
    'GET /acesso/usuarios/x-1/historico/',
  ].map((rota) => [rota, []]),
)

const cair = () => {
  throw new TypeError('Failed to fetch')
}
const botao = () => screen.queryByRole('button', { name: 'Tentar de novo' })

afterEach(() => vi.unstubAllGlobals())

describe.each(TELAS)('primeira carga: %s', (_item, tela, rota) => {
  it('a queda oferece tentar de novo; o 404 e o 403, não', async () => {
    let resposta: () => unknown = cair
    const chamadas = simularApi({ ...COMO_ADMIN, ...VAZIAS, [rota]: () => resposta() })
    const pedidos = () => chamadas.filter((c) => `${c.metodo} ${c.caminho}` === rota).length
    const endereco = abrirComEndereco(tela)
    await userEvent.click(await screen.findByRole('button', { name: 'Tentar de novo' }))
    await waitFor(() => expect(pedidos()).toBe(2))
    expect(await screen.findByText(SEM_REDE)).toBeInTheDocument()
    expect(endereco()).toBe(tela)

    resposta = () => erro(404, 'NOT_FOUND')
    await userEvent.click(await screen.findByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText(/^Não encontrado\./)).toBeInTheDocument()
    expect(botao()).not.toBeInTheDocument()
  })

  it('sem permissão, só diz isso', async () => {
    simularApi({ ...COMO_ADMIN, ...VAZIAS, [rota]: erro(403, 'PERMISSION_DENIED') })
    abrirComEndereco(tela)
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeInTheDocument()
    expect(botao()).not.toBeInTheDocument()
  })
})

describe('a nova tentativa que dá certo', () => {
  it('mostra a cobrança', async () => {
    let caiu = true
    simularApi({
      ...COMO_ADMIN,
      ...VAZIAS,
      'GET /financeiro/cobrancas/x-1/': () => (caiu ? cair() : detalheDaCobranca('x-1')),
    })
    abrirComEndereco('/cobrancas/x-1')
    const tentar = await screen.findByRole('button', { name: 'Tentar de novo' })
    caiu = false
    await userEvent.click(tentar)
    expect(await screen.findByRole('heading', { name: 'Mensalidade x-1' })).toBeInTheDocument()
    expect(botao()).not.toBeInTheDocument()
  })

  it('mostra as preferências', async () => {
    let caiu = true
    simularApi({
      ...COMO_ADMIN,
      'GET /notificacoes/preferencias/': () =>
        caiu ? [503, 'fora do ar'] : { aviso_na_tela: true, email_informativos: true },
    })
    abrirComEndereco('/preferencias')
    const tentar = await screen.findByRole('button', { name: 'Tentar de novo' })
    caiu = false
    await userEvent.click(tentar)
    expect(await screen.findByLabelText('Aviso na tela')).toBeInTheDocument()
  })
})
