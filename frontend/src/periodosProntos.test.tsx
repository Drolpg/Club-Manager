import { fireEvent, screen, within } from '@testing-library/react'
import user from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ADMIN, SEM_GOOGLE, simularApi } from './test/api'
import { abrirComEndereco } from './test/navegar'

const userEvent = user.setup({ delay: null })
const DO_CLUBE = [
  { codigo: 'EXTRATO', nome: 'Extrato', formatos: ['PDF', 'CSV'], parametros: 'PERIODO' },
  {
    codigo: 'PRESTACAO_DE_CONTAS',
    nome: 'Prestação de contas',
    formatos: ['PDF'],
    parametros: 'PERIODO_E_PENDENTES',
  },
  { codigo: 'FLUXO_DE_CAIXA', nome: 'Fluxo de caixa', formatos: ['PDF'], parametros: 'MESES' },
  { codigo: 'MEUS_DADOS', nome: 'Meus dados', formatos: ['CSV'], parametros: 'NENHUM' },
]

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 10, 20, 15, 30) })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function abrirRelatorios(nome = 'Extrato') {
  const chamadas = simularApi({
    'GET /acesso/sessao/': { usuario: ADMIN },
    'GET /relatorios/tipos/': DO_CLUBE,
    'GET /relatorios/pedidos/': { itens: [], tem_mais: false },
    'POST /relatorios/pedidos/': [201, { id: 'p-1' }],
    ...SEM_GOOGLE,
  })
  abrirComEndereco('/relatorios')
  await screen.findByRole('option', { name: nome })
  await userEvent.selectOptions(screen.getByLabelText('Relatório'), nome)
  return () => chamadas.find((c) => c.metodo === 'POST' && c.caminho === '/relatorios/pedidos/')?.corpo
}

const periodo = (nome: string) => screen.getByRole('button', { name: nome })
const marcados = () =>
  within(screen.getByRole('group', { name: 'Períodos prontos' }))
    .getAllByRole('button')
    .filter((botao) => botao.getAttribute('aria-pressed') === 'true')
    .map((botao) => botao.textContent)
const pedir = () => userEvent.click(screen.getByRole('button', { name: 'Pedir' }))

describe('períodos prontos no pedido de relatório', () => {
  it('um toque preenche De e Até, marca só o escolhido e vai no pedido', async () => {
    const enviado = await abrirRelatorios()
    expect(marcados()).toEqual([])
    await userEvent.click(periodo('Mês passado'))
    expect(screen.getByLabelText('De')).toHaveValue('2026-10-01')
    expect(screen.getByLabelText('Até')).toHaveValue('2026-10-31')
    expect(marcados()).toEqual(['Mês passado'])
    await pedir()
    expect(enviado()).toMatchObject({ parametros: { de: '2026-10-01', ate: '2026-10-31' } })
  })

  it('a data continua editável, e mudá-la desmarca o período', async () => {
    await abrirRelatorios()
    await userEvent.click(periodo('Este ano'))
    fireEvent.change(screen.getByLabelText('Até'), { target: { value: '2026-11-10' } })
    expect(screen.getByLabelText('De')).toHaveValue('2026-01-01')
    expect(screen.getByLabelText('Até')).toHaveValue('2026-11-10')
    expect(marcados()).toEqual([])
  })

  it('em janeiro, "Este mês" e "Este ano" são iguais, e só o tocado fica marcado', async () => {
    vi.setSystemTime(new Date(2027, 0, 1, 9))
    await abrirRelatorios()
    await userEvent.click(periodo('Este ano'))
    expect(marcados()).toEqual(['Este ano'])
  })

  it('o período pronto vale no lugar do mês já escolhido', async () => {
    const enviado = await abrirRelatorios()
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Mês' }), 'Março')
    await userEvent.click(periodo('Últimos 7 dias'))
    expect(screen.getByRole('combobox', { name: 'Mês' })).toHaveValue('')
    await pedir()
    expect(enviado()).toMatchObject({ parametros: { de: '2026-11-14', ate: '2026-11-20' } })
  })

  it('escolher um mês depois desmarca o período e tira as datas dele', async () => {
    const enviado = await abrirRelatorios()
    await userEvent.click(periodo('Este ano'))
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Mês' }), 'Março')
    expect(marcados()).toEqual([])
    expect(screen.getByLabelText('De')).toHaveValue('')
    await pedir()
    expect(enviado()).toMatchObject({ parametros: { mes: '2026-03' } })
  })

  it('"Só pendentes" não desmarca o período nem se perde ao escolher um', async () => {
    const enviado = await abrirRelatorios('Prestação de contas')
    await userEvent.click(periodo('Este mês'))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Só pendentes' }))
    expect(marcados()).toEqual(['Este mês'])
    await userEvent.click(periodo('Mês passado'))
    await pedir()
    expect(enviado()).toMatchObject({
      parametros: { de: '2026-10-01', ate: '2026-10-31', so_pendentes: true },
    })
  })

  it('no relatório por mês, preenche os meses e só oferece os que têm mais de um', async () => {
    const enviado = await abrirRelatorios('Fluxo de caixa')
    for (const nome of ['Últimos 7 dias', 'Este mês', 'Mês passado']) {
      expect(screen.queryByRole('button', { name: nome })).not.toBeInTheDocument()
    }
    await userEvent.click(periodo('Últimos 12 meses'))
    expect(screen.getByRole('combobox', { name: 'Do mês' })).toHaveValue('12')
    expect(screen.getByRole('combobox', { name: 'Do mês: ano' })).toHaveValue('2025')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Até o mês' }), 'Outubro')
    expect(marcados()).toEqual([])
    await pedir()
    expect(enviado()).toMatchObject({ parametros: { de: '2025-12', ate: '2026-10' } })
  })

  it('o relatório sem período não oferece nenhum', async () => {
    await abrirRelatorios()
    expect(marcados()).toEqual([])
    await userEvent.selectOptions(screen.getByLabelText('Relatório'), 'Meus dados')
    expect(screen.queryByRole('group', { name: 'Períodos prontos' })).not.toBeInTheDocument()
  })

  it('escolher por botão também conta como formulário preenchido ao sair', async () => {
    await abrirRelatorios()
    await userEvent.click(periodo('Este mês'))
    const saida = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(saida)
    expect(saida.defaultPrevented).toBe(true)
  })
})

describe('períodos prontos nos filtros', () => {
  const escolhido = () => screen.getByRole('combobox', { name: 'Período' })

  function abrirLista(caminho: string) {
    simularApi({ 'GET /acesso/sessao/': { usuario: ADMIN }, ...SEM_GOOGLE })
    return abrirComEndereco(caminho)
  }

  const TELAS = ['/entradas', '/saidas', '/cobrancas', '/eventos/historico']
  it.each(TELAS)('em %s, escolher filtra na hora, e mudar a data desmarca', async (tela) => {
    const endereco = abrirLista(tela)
    await screen.findByLabelText('De')
    expect(escolhido()).toHaveDisplayValue('Pelas datas')
    await userEvent.selectOptions(escolhido(), 'Mês passado')
    expect(endereco()).toBe(`${tela}?de=2026-10-01&ate=2026-10-31`)
    expect(screen.getByLabelText('De')).toHaveValue('2026-10-01')
    expect(escolhido()).toHaveDisplayValue('Mês passado')
    fireEvent.change(screen.getByLabelText('Até'), { target: { value: '2026-10-15' } })
    expect(endereco()).toBe(`${tela}?de=2026-10-01&ate=2026-10-15`)
    expect(escolhido()).toHaveDisplayValue('Pelas datas')
  })

  it('nos lançamentos, preenche e espera o "Filtrar", como os outros campos', async () => {
    const endereco = abrirLista('/lancamentos')
    await screen.findByLabelText('De')
    await userEvent.selectOptions(escolhido(), 'Este mês')
    expect(screen.getByLabelText('Até')).toHaveValue('2026-11-30')
    expect(endereco()).toBe('/lancamentos')
    await userEvent.click(screen.getByRole('button', { name: 'Filtrar' }))
    expect(endereco()).toBe('/lancamentos?de=2026-11-01&ate=2026-11-30')
    expect(escolhido()).toHaveDisplayValue('Este mês')
  })

  it('voltar a "Pelas datas" guarda as datas para acertar à mão', async () => {
    abrirLista('/entradas')
    await screen.findByLabelText('De')
    await userEvent.selectOptions(escolhido(), 'Este ano')
    await userEvent.selectOptions(escolhido(), 'Pelas datas')
    expect(escolhido()).toHaveDisplayValue('Pelas datas')
    expect(screen.getByLabelText('De')).toHaveValue('2026-01-01')
  })
})
