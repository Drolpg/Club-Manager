import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import user from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { erro, simularApi } from './test/api'
import { AGORA, COMO_ADMIN } from './test/dados'
import { abrirComEndereco } from './test/navegar'

// Renomear na própria linha: sair ou abrir outra linha não perde o texto sem perguntar.

const userEvent = user.setup({ delay: null })
const fecharPergunta = () => !fireEvent(window, new Event('beforeunload', { cancelable: true }))
const pergunta = async () => within(await screen.findByRole('dialog', { name: 'Descartar' }))

const categoria = (id: string, nome: string) => ({ id, nome, ativa: true, criada_em: AGORA })
const item = (id: string, nome: string) => ({ id, nome, ativo: true })

afterEach(() => vi.unstubAllGlobals())

describe.each([
  ['documento', '/admin/categorias-de-documento', '/comunicacao/categorias/'],
  ['evento', '/admin/categorias-de-evento', '/eventos/categorias/'],
])('categoria de %s', (_qual, tela, rota) => {
  const ROTAS = { ...COMO_ADMIN, [`GET ${rota}?todas=1`]: [categoria('k-1', 'Jogo'), categoria('k-2', 'Festa')] }

  it('pergunta ao sair, também depois da recusa, e deixa de perguntar quando salva', async () => {
    let recusar = true
    const chamadas = simularApi({
      ...ROTAS,
      [`POST ${rota}k-1/editar/`]: () => (recusar ? erro(409, 'CATEGORIA_JA_EXISTE') : categoria('k-1', 'Jogo oficial')),
    })
    abrirComEndereco(tela)
    const campo = await screen.findByLabelText('Nome de Jogo')
    expect(fecharPergunta()).toBe(false)
    await userEvent.type(campo, ' oficial')
    expect(fecharPergunta()).toBe(true)

    await userEvent.type(campo, '{Enter}')
    await screen.findByRole('alert')
    expect(fecharPergunta()).toBe(true)
    recusar = false
    const linha = within(screen.getByRole('listitem', { name: 'Jogo' }))
    await userEvent.click(linha.getByRole('button', { name: 'Renomear' }))
    await waitFor(() => expect(fecharPergunta()).toBe(false))
    const envios = chamadas.filter((c) => c.metodo === 'POST')
    expect(envios.map((c) => c.corpo)).toEqual([{ nome: 'Jogo oficial' }, { nome: 'Jogo oficial' }])
  })
})

describe.each(['cargos', 'setores'])('%s', (tipo) => {
  const lista = `GET /permissoes/${tipo}/`
  const linha = (nome: string) => within(screen.getByRole('row', { name: new RegExp(nome) }))

  async function abrirPrimeira(extras: Record<string, unknown> = {}) {
    const chamadas = simularApi({ ...COMO_ADMIN, [lista]: [item('i-1', 'Apoio'), item('i-2', 'Base')], ...extras })
    abrirComEndereco(`/admin/${tipo}`)
    await screen.findByText('Apoio')
    await userEvent.click(linha('Apoio').getByRole('button', { name: 'Renomear' }))
    return chamadas
  }

  it('pergunta ao sair e antes de abrir outra linha', async () => {
    await abrirPrimeira()
    expect(fecharPergunta()).toBe(false)
    await userEvent.type(screen.getByLabelText('Novo nome'), ' geral')
    expect(fecharPergunta()).toBe(true)

    await userEvent.click(linha('Base').getByRole('button', { name: 'Renomear' }))
    await userEvent.click((await pergunta()).getByRole('button', { name: 'Cancelar' }))
    expect(screen.getByLabelText('Novo nome')).toHaveValue('Apoio geral')

    await userEvent.click(linha('Base').getByRole('button', { name: 'Renomear' }))
    await userEvent.click((await pergunta()).getByRole('button', { name: 'Descartar' }))
    await waitFor(() => expect(screen.getByLabelText('Novo nome')).toHaveValue('Base'))
    expect(fecharPergunta()).toBe(false)
  })

  it('intacta, abre a outra linha sem perguntar; "Cancelar" e salvar encerram a edição', async () => {
    const chamadas = await abrirPrimeira({ [`POST /permissoes/${tipo}/i-2/renomear/`]: item('i-2', 'Base sub-20') })
    await userEvent.click(linha('Base').getByRole('button', { name: 'Renomear' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Novo nome'), ' sub-20')
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(fecharPergunta()).toBe(false)

    await userEvent.click(linha('Base').getByRole('button', { name: 'Renomear' }))
    await userEvent.type(screen.getByLabelText('Novo nome'), ' sub-20{Enter}')
    await waitFor(() => expect(screen.queryByLabelText('Novo nome')).not.toBeInTheDocument())
    expect(fecharPergunta()).toBe(false)
    expect(chamadas.filter((c) => c.metodo === 'POST').map((c) => c.corpo)).toEqual([{ nome: 'Base sub-20' }])
  })
})
