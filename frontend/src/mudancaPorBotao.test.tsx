import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import user from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MARCA_PADRAO_NEUTRA } from './api/marca'
import { simularApi } from './test/api'
import { COMO_ADMIN, REFERENCIAS_DE_GASTOS, detalheDaCobranca } from './test/dados'
import { abrirComEndereco } from './test/navegar'

// O que se muda por botão não dispara o `onChange` do formulário, e também se perde ao sair.

const userEvent = user.setup({ delay: null })
const clicar = async (nome: string) => userEvent.click(await screen.findByRole('button', { name: nome }))
const fecharPergunta = () => !fireEvent(window, new Event('beforeunload', { cancelable: true }))

const RENEGOCIAVEL = {
  ...COMO_ADMIN,
  'GET /financeiro/cobrancas/c-1/': detalheDaCobranca('c-1', { acoes: ['renegociar', 'isentar'] }),
  'GET /financeiro/cobrancas/c-1/historico/': [],
}

afterEach(() => vi.unstubAllGlobals())

describe('mudança feita por botão', () => {
  it('pôr e tirar item do gasto', async () => {
    simularApi({ ...COMO_ADMIN, 'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS })
    abrirComEndereco('/gastos/novo')
    await screen.findByRole('option', { name: 'Transporte' })
    expect(fecharPergunta()).toBe(false)
    await clicar('Adicionar item')
    expect(fecharPergunta()).toBe(true)
  })

  it('pôr parcela: pergunta ao sair e ao trocar de ação', async () => {
    simularApi(RENEGOCIAVEL)
    abrirComEndereco('/cobrancas/c-1')
    await clicar('Renegociar')
    expect(fecharPergunta()).toBe(false)
    await clicar('Adicionar parcela')
    expect(fecharPergunta()).toBe(true)
    await clicar('Isentar')
    expect(await screen.findByRole('dialog', { name: 'Descartar' })).toBeInTheDocument()
  })

  it('tirar o escudo da marca, e salvar encerra a pergunta', async () => {
    const comEscudo = { ...MARCA_PADRAO_NEUTRA, escudo_url: '/api/v1/marca/ativos/a-1/' }
    simularApi({
      ...COMO_ADMIN,
      'GET /marca/': comEscudo,
      'GET /marca/historico/?limite=20': { itens: [], tem_mais: false },
      'PUT /marca/': MARCA_PADRAO_NEUTRA,
    })
    abrirComEndereco('/admin/marca')
    const remover = await screen.findByRole('button', { name: /^Remover Escudo/ })
    expect(fecharPergunta()).toBe(false)
    await userEvent.click(remover)
    expect(fecharPergunta()).toBe(true)
    await clicar('Salvar identidade')
    await waitFor(() => expect(fecharPergunta()).toBe(false))
  })

  it('a justificativa da restauração da marca', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /marca/': MARCA_PADRAO_NEUTRA,
      'GET /marca/historico/?limite=20': { itens: [], tem_mais: false },
    })
    abrirComEndereco('/admin/marca')
    await userEvent.type(await screen.findByLabelText(/Justificativa da restauração/), 'Troca de gestão')
    expect(fecharPergunta()).toBe(true)
    await userEvent.click(screen.getByRole('link', { name: 'Preferências' }))
    expect(within(await screen.findByRole('dialog')).getByText(/Descartar o que/)).toBeInTheDocument()
  })
})
