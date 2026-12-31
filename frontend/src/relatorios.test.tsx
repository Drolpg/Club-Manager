import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { hoje } from './formatos'
import { DIRETOR, SEM_GOOGLE, erro, simularApi, type Chamada } from './test/api'

const RESUMO = { 'GET /notificacoes/resumo/': { nao_lidas: 0, mais_recente_id: null } }
const SEM_PAINEL = {
  'GET /relatorios/dashboard/': [500, { error: { code: 'INTERNAL_ERROR', message: 'x', details: null } }],
}
const MINHAS = {
  'GET /permissoes/minhas/': {
    cargo: { id: 'ca-1', nome: 'Diretor', ativo: true },
    setores: [],
    permissoes: [],
  },
}
const MEUS_DADOS = { codigo: 'MEUS_DADOS', nome: 'Meus dados', formatos: ['CSV'], parametros: 'NENHUM' }
const DO_CLUBE = [
  { codigo: 'EXTRATO', nome: 'Extrato', formatos: ['PDF', 'CSV'], parametros: 'PERIODO' },
  { codigo: 'INADIMPLENCIA', nome: 'Inadimplência', formatos: ['PDF', 'CSV'], parametros: 'NENHUM' },
  {
    codigo: 'PRESTACAO_DE_CONTAS',
    nome: 'Prestação de contas',
    formatos: ['PDF', 'CSV'],
    parametros: 'PERIODO_E_PENDENTES',
  },
  { codigo: 'FLUXO_DE_CAIXA', nome: 'Fluxo de caixa', formatos: ['PDF', 'CSV'], parametros: 'MESES' },
  MEUS_DADOS,
]
const VAZIA = { itens: [], tem_mais: false }
const NOMES: Record<string, string> = Object.fromEntries(DO_CLUBE.map((t) => [t.codigo, t.nome]))

function pedido(extra: Record<string, unknown>) {
  return {
    id: 'p-1',
    tipo: 'EXTRATO',
    tipo_nome: 'Extrato',
    formato: 'PDF',
    parametros: { de: '2026-10-01', ate: '2026-10-31' },
    situacao: 'NA_FILA',
    pedido_em: '2026-11-20T10:00:00-03:00',
    concluido_em: null,
    expira_em: null,
    disponivel: false,
    codigo_da_falha: '',
    ...extra,
  }
}

function comCargo(rotas: Record<string, unknown>) {
  return simularApi({
    'GET /acesso/sessao/': { usuario: { ...DIRETOR, tem_cargo: true } },
    'GET /relatorios/tipos/': DO_CLUBE,
    'GET /relatorios/pedidos/': VAZIA,
    ...MINHAS,
    ...SEM_PAINEL,
    ...SEM_GOOGLE,
    ...RESUMO,
    ...rotas,
  })
}

function abrir(caminho = '/relatorios') {
  render(
    <MemoryRouter initialEntries={[caminho]}>
      <App />
    </MemoryRouter>,
  )
}

/** Espera os tipos chegarem da API antes de escolher: o `select` aparece antes das opções. */
async function escolher(codigo: string) {
  await screen.findByRole('option', { name: NOMES[codigo] })
  await userEvent.selectOptions(screen.getByLabelText('Relatório'), codigo)
}

function pedidos(chamadas: Chamada[]) {
  return chamadas.filter((c) => c.metodo === 'POST' && c.caminho === '/relatorios/pedidos/')
}

afterEach(() => {
  vi.useRealTimers()
})

describe('Relatórios', () => {
  it('aparece no menu de todo usuário logado, e o sem cargo só pode pedir "Meus dados"', async () => {
    simularApi({
      'GET /acesso/sessao/': { usuario: { ...DIRETOR, tem_cargo: false } },
      'GET /relatorios/tipos/': [MEUS_DADOS],
      'GET /relatorios/pedidos/': VAZIA,
      ...SEM_PAINEL,
      ...SEM_GOOGLE,
      ...RESUMO,
    })
    abrir('/')

    await userEvent.click(await screen.findByRole('link', { name: 'Relatórios' }))

    const tipo = await screen.findByLabelText('Relatório')
    const tipos = await within(tipo).findAllByRole('option')
    expect(tipos.map((o) => o.textContent)).toEqual(['Meus dados'])
    const formatos = within(screen.getByLabelText('Formato')).getAllByRole('option')
    expect(formatos.map((o) => o.textContent)).toEqual(['CSV'])
    expect(screen.getByText(/disponível por 7 dias/)).toBeInTheDocument()
  })

  it('pede o extrato do mês em PDF', async () => {
    const chamadas = comCargo({ 'POST /relatorios/pedidos/': [202, pedido({})] })
    abrir()

    await escolher('EXTRATO')
    await userEvent.selectOptions(screen.getByLabelText('Mês'), 'Outubro')
    await userEvent.selectOptions(screen.getByLabelText('Mês: ano'), '2026')
    await userEvent.click(screen.getByRole('button', { name: 'Pedir' }))

    expect(await screen.findByText(/Pedido na fila/)).toBeInTheDocument()
    expect(pedidos(chamadas)[0].corpo).toEqual({
      tipo: 'EXTRATO',
      formato: 'PDF',
      parametros: { mes: '2026-10' },
    })
  })

  it('pede a prestação de contas de um período, só pendentes, em CSV', async () => {
    const chamadas = comCargo({ 'POST /relatorios/pedidos/': [202, pedido({})] })
    abrir()

    await escolher('PRESTACAO_DE_CONTAS')
    await userEvent.selectOptions(screen.getByLabelText('Formato'), 'CSV')
    await userEvent.type(screen.getByLabelText('De'), '2026-10-01')
    await userEvent.type(screen.getByLabelText('Até'), '2026-10-31')
    await userEvent.click(screen.getByLabelText('Só pendentes'))
    await userEvent.click(screen.getByRole('button', { name: 'Pedir' }))

    await screen.findByText(/Pedido na fila/)
    expect(pedidos(chamadas)[0].corpo).toEqual({
      tipo: 'PRESTACAO_DE_CONTAS',
      formato: 'CSV',
      parametros: { de: '2026-10-01', ate: '2026-10-31', so_pendentes: true },
    })
  })

  it('pede o fluxo de caixa em meses e a inadimplência sem parâmetros', async () => {
    const chamadas = comCargo({ 'POST /relatorios/pedidos/': [202, pedido({})] })
    abrir()

    await escolher('FLUXO_DE_CAIXA')
    await userEvent.selectOptions(screen.getByLabelText('Do mês'), 'Setembro')
    await userEvent.selectOptions(screen.getByLabelText('Do mês: ano'), '2026')
    await userEvent.selectOptions(screen.getByLabelText('Até o mês'), 'Novembro')
    await userEvent.selectOptions(screen.getByLabelText('Até o mês: ano'), '2026')
    await userEvent.click(screen.getByRole('button', { name: 'Pedir' }))
    await screen.findByText(/Pedido na fila/)
    await userEvent.selectOptions(screen.getByLabelText('Relatório'), 'INADIMPLENCIA')
    expect(screen.queryByLabelText('Mês')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Pedir' }))

    await vi.waitFor(() => expect(pedidos(chamadas)).toHaveLength(2))
    expect(pedidos(chamadas).map((c) => c.corpo)).toEqual([
      { tipo: 'FLUXO_DE_CAIXA', formato: 'PDF', parametros: { de: '2026-09', ate: '2026-11' } },
      { tipo: 'INADIMPLENCIA', formato: 'PDF', parametros: {} },
    ])
  })

  it('mostra o erro do campo, a falta de permissão e o limite de pedidos', async () => {
    let vez = 0
    const respostas = [
      erro(400, 'VALIDATION_ERROR', 'x', { mes: ['Escolha o mês corrente ou um anterior.'] }),
      erro(403, 'PERMISSION_DENIED'),
      erro(409, 'PEDIDOS_EM_ANDAMENTO'),
    ]
    comCargo({ 'POST /relatorios/pedidos/': () => respostas[vez++] })
    abrir()

    await escolher('EXTRATO')
    await userEvent.selectOptions(screen.getByLabelText('Mês'), 'Janeiro')
    const pedir = screen.getByRole('button', { name: 'Pedir' })
    await userEvent.click(pedir)
    expect(await screen.findByText('Escolha o mês corrente ou um anterior.')).toBeInTheDocument()
    await userEvent.click(pedir)
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeInTheDocument()
    await userEvent.click(pedir)
    expect(await screen.findByText(/três relatórios na fila ou sendo gerados/)).toBeInTheDocument()
  })

  it('lista os próprios pedidos, baixa o pronto e pede de novo o que expirou ou falhou', async () => {
    const pronto = pedido({
      id: 'p-pronto',
      situacao: 'PRONTO',
      disponivel: true,
      concluido_em: '2026-11-20T10:01:00-03:00',
      expira_em: '2026-11-27T10:01:00-03:00',
    })
    const expirado = pedido({
      id: 'p-exp',
      situacao: 'EXPIRADO',
      tipo: 'INADIMPLENCIA',
      tipo_nome: 'Inadimplência',
      parametros: {},
    })
    const falhou = pedido({ id: 'p-fal', situacao: 'FALHOU', formato: 'CSV' })
    const chamadas = comCargo({
      'GET /relatorios/pedidos/': { itens: [pronto, expirado, falhou], tem_mais: false },
      'POST /relatorios/pedidos/': [202, pedido({ id: 'p-novo' })],
    })
    abrir()

    const lista = await screen.findByRole('table', { name: 'Meus relatórios' })
    const linhas = within(lista).getAllByRole('row').slice(1)
    expect(within(linhas[0]).getByText('Pronto')).toBeInTheDocument()
    expect(within(linhas[0]).getByText('01/10/2026 a 31/10/2026')).toBeInTheDocument()
    expect(within(linhas[0]).getByText(/27\/11\/2026/)).toBeInTheDocument()
    expect(within(linhas[0]).getByRole('link', { name: 'Baixar' })).toHaveAttribute(
      'href',
      '/api/v1/relatorios/pedidos/p-pronto/arquivo/',
    )
    for (const linha of linhas.slice(1)) {
      expect(within(linha).queryByRole('link', { name: 'Baixar' })).not.toBeInTheDocument()
    }
    expect(within(linhas[1]).getByText('Expirado')).toBeInTheDocument()
    expect(within(linhas[2]).getByText('Falhou')).toBeInTheDocument()

    await userEvent.click(within(linhas[1]).getByRole('button', { name: 'Pedir de novo' }))
    await vi.waitFor(() => expect(pedidos(chamadas)).toHaveLength(1))
    expect(pedidos(chamadas)[0].corpo).toEqual({ tipo: 'INADIMPLENCIA', formato: 'PDF', parametros: {} })
  })

  it('consulta a cada 3 segundos enquanto há pedido em andamento e para quando acaba', async () => {
    vi.useFakeTimers()
    let vez = 0
    const listas = [
      { itens: [pedido({ situacao: 'NA_FILA' })], tem_mais: false },
      { itens: [pedido({ situacao: 'GERANDO' })], tem_mais: false },
      {
        itens: [pedido({ situacao: 'PRONTO', disponivel: true, expira_em: '2026-11-27T10:00:00-03:00' })],
        tem_mais: false,
      },
    ]
    const proxima = () => listas[Math.min(vez++, listas.length - 1)]
    const chamadas = comCargo({ 'GET /relatorios/pedidos/': proxima })
    abrir()
    const passar = async (ms: number) => {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(ms)
      })
    }
    const consultas = () =>
      chamadas.filter((c) => c.caminho === '/relatorios/pedidos/' && c.metodo === 'GET').length

    await passar(0)
    expect(consultas()).toBe(1)
    await passar(3000)
    expect(consultas()).toBe(2)
    await passar(3000)
    expect(consultas()).toBe(3)
    expect(screen.getByRole('link', { name: 'Baixar' })).toBeInTheDocument()
    await passar(9000)
    expect(consultas()).toBe(3)
  })
})

// RF-205: os mesmos relatórios, lidos na tela.
describe('Relatório na tela', () => {
  const NA_TELA = DO_CLUBE.map((t) => ({ ...t, em_tela: t.codigo !== 'MEUS_DADOS' }))
  const COLUNAS = [
    { nome: 'Realizado em', tipo: 'DATA' },
    { nome: 'Tipo', tipo: 'TEXTO' },
    { nome: 'Contraparte', tipo: 'TEXTO' },
    { nome: 'Valor', tipo: 'DINHEIRO' },
    { nome: 'Dias', tipo: 'INTEIRO' },
    { nome: 'Em atraso', tipo: 'SIM_NAO' },
    { nome: 'Novidade', tipo: 'TIPO_NOVO' },
  ]
  const linha = (n: number) => ['2026-10-05', `Entrada ${n}`, null, '-1234.50', 1200, false, 'cru']
  const linhas = (de: number, quantas: number) => Array.from({ length: quantas }, (_, i) => linha(de + i))

  function extrato(tabela: Record<string, unknown> = {}) {
    return {
      tipo: 'EXTRATO',
      titulo: 'Extrato',
      parametros: '01/10/2026 a 31/10/2026',
      resumo: [
        { rotulo: 'Saldo no início', valor: '10.00', tipo: 'DINHEIRO' },
        { rotulo: 'Lançamentos', valor: 1500, tipo: 'INTEIRO' },
      ],
      tabelas: [
        {
          posicao: 0,
          titulo: 'Lançamentos',
          colunas: COLUNAS,
          linhas: linhas(1, 2),
          a_partir_de: 0,
          total_de_linhas: 2,
          versao: 'v1',
          ...tabela,
        },
      ],
    }
  }

  const comTela = (rotas: Record<string, unknown>) => comCargo({ 'GET /relatorios/tipos/': NA_TELA, ...rotas })
  const OUTUBRO = 'GET /relatorios/em-tela/?tipo=EXTRATO&mes=2026-10'

  async function verOutubro() {
    await escolher('EXTRATO')
    await userEvent.selectOptions(screen.getByLabelText('Mês'), 'Outubro')
    await userEvent.selectOptions(screen.getByLabelText('Mês: ano'), '2026')
    await userEvent.click(screen.getByRole('button', { name: 'Ver na tela' }))
  }

  it('mostra o resumo e a tabela, cada valor pelo tipo da coluna, sem pedir arquivo', async () => {
    const chamadas = comTela({ [OUTUBRO]: extrato() })
    abrir()
    await verOutubro()

    const resultado = within(await screen.findByRole('region', { name: 'Extrato na tela' }))
    expect(resultado.getByRole('heading', { name: 'Extrato' })).toHaveFocus()
    expect(resultado.getByText('01/10/2026 a 31/10/2026')).toBeInTheDocument()
    expect(resultado.getByText('Saldo no início').closest('.ds-metrica')).toHaveTextContent('R$ 10,00')
    expect(resultado.getByText('1.500')).toBeInTheDocument()
    const primeira = resultado.getAllByRole('row')[1]
    expect(within(primeira).getAllByRole('cell').map((celula) => celula.textContent)).toEqual([
      '05/10/2026',
      'Entrada 1',
      '—',
      '-R$ 1.234,50',
      '1.200',
      'Não',
      'cru',
    ])
    expect(resultado.queryByRole('button', { name: 'Carregar mais' })).toBeNull()
    expect(pedidos(chamadas)).toHaveLength(0)
  })

  it('dali, pede o arquivo com os mesmos parâmetros, mesmo com o formulário já mudado', async () => {
    const chamadas = comTela({ [OUTUBRO]: extrato(), 'POST /relatorios/pedidos/': [202, pedido({})] })
    abrir()
    await verOutubro()
    await screen.findByRole('region', { name: 'Extrato na tela' })
    await userEvent.selectOptions(screen.getByLabelText('Relatório'), 'INADIMPLENCIA')
    await userEvent.click(screen.getByRole('button', { name: 'Pedir em CSV' }))

    expect(await screen.findByText(/Pedido na fila/)).toBeInTheDocument()
    expect(pedidos(chamadas)[0].corpo).toEqual({
      tipo: 'EXTRATO',
      formato: 'CSV',
      parametros: { mes: '2026-10' },
    })
    await userEvent.click(screen.getByRole('button', { name: 'Fechar' }))
    expect(screen.queryByRole('region', { name: 'Extrato na tela' })).toBeNull()
  })

  it('carrega o resto da tabela em partes', async () => {
    const grande = { linhas: linhas(1, 100), total_de_linhas: 1102 }
    const parte = extrato({ linhas: linhas(101, 100), a_partir_de: 100, total_de_linhas: 1102 })
    comTela({ [OUTUBRO]: extrato(grande), [`${OUTUBRO}&tabela=0&a_partir_de=100`]: parte })
    abrir()
    await verOutubro()
    expect(await screen.findByText('Mostrando 100 de 1.102 linhas.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Carregar mais' }))
    expect(await screen.findByText('Mostrando 200 de 1.102 linhas.')).toBeInTheDocument()
    expect(screen.getByText('Entrada 200')).toBeInTheDocument()
  })

  // O segundo caso é o de uma linha que saiu e outra que entrou: só a versão conta.
  it.each([103, 102])('se o relatório mudou entre as partes, avisa em vez de emendar (%i)', async (total) => {
    const parte = extrato({
      linhas: linhas(101, 2),
      a_partir_de: 100,
      total_de_linhas: total,
      versao: 'v2',
    })
    comTela({
      [OUTUBRO]: extrato({ linhas: linhas(1, 100), total_de_linhas: 102 }),
      [`${OUTUBRO}&tabela=0&a_partir_de=100`]: parte,
    })
    abrir()
    await verOutubro()
    await userEvent.click(await screen.findByRole('button', { name: 'Carregar mais' }))
    expect(await screen.findByText(/mudou enquanto você lia/)).toBeInTheDocument()
    expect(screen.queryByText('Entrada 101')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Carregar mais' })).toBeNull()
  })

  it('o período vazio diz isso, e não mostra tabela em branco', async () => {
    comTela({ [OUTUBRO]: extrato({ linhas: [], total_de_linhas: 0 }) })
    abrir()
    await verOutubro()
    expect(await screen.findByText('Nenhum registro neste relatório.')).toBeInTheDocument()
    expect(screen.getByText('Saldo no início')).toBeInTheDocument()
    expect(screen.queryByRole('table', { name: 'Lançamentos' })).toBeNull()
  })

  it('o período maior que o da tela é recusado no campo, com a saída pelo arquivo', async () => {
    const texto = 'Na tela cabem até 12 meses. Para um período maior, peça o PDF ou o CSV.'
    comTela({
      'GET /relatorios/em-tela/?tipo=FLUXO_DE_CAIXA&de=2024-09&ate=2026-11': erro(400, 'VALIDATION_ERROR', 'x', {
        ate: [texto],
      }),
    })
    abrir()
    await escolher('FLUXO_DE_CAIXA')
    await userEvent.selectOptions(screen.getByLabelText('Do mês'), 'Setembro')
    await userEvent.selectOptions(screen.getByLabelText('Do mês: ano'), '2024')
    await userEvent.selectOptions(screen.getByLabelText('Até o mês'), 'Novembro')
    await userEvent.selectOptions(screen.getByLabelText('Até o mês: ano'), '2026')
    await userEvent.click(screen.getByRole('button', { name: 'Ver na tela' }))
    expect(await screen.findByText(texto)).toBeInTheDocument()
  })

  it('os atalhos abrem o extrato do mês e a inadimplência sem escolher nada', async () => {
    const mes = hoje().slice(0, 7)
    const chamadas = comTela({
      [`GET /relatorios/em-tela/?tipo=EXTRATO&mes=${mes}`]: extrato(),
      'GET /relatorios/em-tela/?tipo=INADIMPLENCIA': { ...extrato(), tipo: 'INADIMPLENCIA', titulo: 'Inadimplência' },
    })
    abrir()
    await userEvent.click(await screen.findByRole('button', { name: 'Extrato do mês' }))
    await screen.findByRole('region', { name: 'Extrato na tela' })
    await userEvent.click(screen.getByRole('button', { name: 'Inadimplência de hoje' }))
    await screen.findByRole('region', { name: 'Inadimplência na tela' })
    expect(chamadas.filter((c) => c.caminho.startsWith('/relatorios/em-tela/'))).toHaveLength(2)
  })

  it('"Meus dados" só sai em arquivo, e quem não lê a gestão não vê atalho', async () => {
    comCargo({ 'GET /relatorios/tipos/': [{ ...MEUS_DADOS, em_tela: false }] })
    abrir()
    await screen.findByRole('option', { name: 'Meus dados' })
    expect(screen.queryByRole('button', { name: 'Ver na tela' })).toBeNull()
    expect(screen.queryByRole('group', { name: 'Ver agora' })).toBeNull()
  })
})
