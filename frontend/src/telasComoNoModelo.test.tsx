import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { DIRETOR, SEM_GOOGLE, simularApi } from './test/api'
import { Opcoes } from './ui'

const COMO_DIRETOR = {
  'GET /acesso/sessao/': { usuario: { ...DIRETOR, tem_cargo: true } },
  'GET /permissoes/minhas/': {
    cargo: { id: 'ca-1', nome: 'Diretor', ativo: true },
    setores: [],
    permissoes: [],
  },
  'GET /notificacoes/resumo/': { nao_lidas: 0, mais_recente_id: null },
  ...SEM_GOOGLE,
}

afterEach(() => vi.unstubAllGlobals())

function abrir(caminho: string) {
  return render(
    <MemoryRouter initialEntries={[caminho]}>
      <App />
    </MemoryRouter>,
  )
}

describe('Opcoes', () => {
  it('é um grupo com nome, e só a escolhida fica marcada', async () => {
    const aoEscolher = vi.fn()
    const opcoes = [
      { valor: 'a', rotulo: 'Todas' },
      { valor: 'b', rotulo: 'Em atraso' },
    ]
    render(<Opcoes rotulo="Filas" opcoes={opcoes} valor="a" aoEscolher={aoEscolher} />)
    const grupo = screen.getByRole('group', { name: 'Filas' })
    expect(within(grupo).getByRole('button', { name: 'Todas', pressed: true })).toBeInTheDocument()
    await userEvent.click(within(grupo).getByRole('button', { name: 'Em atraso', pressed: false }))
    expect(aoEscolher).toHaveBeenCalledWith('b')
  })
})

describe('Lançamentos', () => {
  it('as opções do alto aplicam o tipo na hora e mantêm o período', async () => {
    const vazia = { itens: [], tem_mais: false }
    const doPeriodo = '/financeiro/lancamentos/?de=2026-11-01&ate=2026-11-30'
    const chamadas = simularApi({
      ...COMO_DIRETOR,
      [`GET ${doPeriodo}`]: vazia,
      [`GET ${doPeriodo}&tipo=ESTORNO`]: vazia,
    })
    abrir('/lancamentos?de=2026-11-01&ate=2026-11-30')
    const tipos = await screen.findByRole('group', { name: 'Tipo de lançamento' })
    const nomes = within(tipos)
      .getAllByRole('button')
      .map((botao) => botao.textContent)
    expect(nomes).toEqual(['Todos', 'Cobranças', 'Entradas', 'Saídas', 'Estornos'])
    await userEvent.click(within(tipos).getByRole('button', { name: 'Estornos' }))
    await waitFor(() => expect(chamadas.at(-1)?.caminho).toBe(`${doPeriodo}&tipo=ESTORNO`))
    expect(within(tipos).getByRole('button', { name: 'Estornos', pressed: true })).toBeInTheDocument()
    expect(screen.getByLabelText('De')).toHaveValue('2026-11-01')
  })
})

describe('Início', () => {
  it('o cartão de cargo e permissões tem o título "Meu acesso"', async () => {
    simularApi({ ...COMO_DIRETOR })
    abrir('/')
    const acesso = await screen.findByRole('region', { name: 'Meu acesso' })
    expect(within(acesso).getByRole('heading', { level: 2, name: 'Meu acesso' })).toBeInTheDocument()
    expect(within(acesso).getByRole('heading', { level: 3, name: 'Minhas permissões' })).toBeInTheDocument()
  })
})
