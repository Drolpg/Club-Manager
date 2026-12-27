import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { ADMIN, DIRETOR, SEM_GOOGLE, simularApi } from './test/api'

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

const vazio = { quantidade: 0, total: '0.00' }

function completo({ doMes = {}, hoje = {}, ...resto }: Record<string, object | string> = {}) {
  return {
    tipo: 'COMPLETO',
    mes: '2026-11',
    meses: { de: '2026-10', ate: '2026-11' },
    do_mes: {
      entradas: '1475.50',
      saidas: '250.00',
      resultado: '1225.50',
      saldo_acumulado: '44821.50',
      a_receber: { quantidade: 3, total: '285.50' },
      proporcao: { entradas: 855, saidas: 145 },
      ...(doMes as object),
    },
    hoje: {
      data: '2026-11-28',
      comprometido: '1050.00',
      saldo_livre: '43771.50',
      pendencias_de_validacao: {
        pagamentos: { quantidade: 1, total: '125.50' },
        entradas: { quantidade: 2, total: '350.00' },
      },
      pendencias_de_aprovacao: {
        minha_fila: 4,
        por_tipo: [{ tipo: 'financeiro.gasto', nome: 'Gasto', quantidade: 5 }],
      },
      prestacoes_pendentes: { aguardando: 2, em_atraso: 1, em_conferencia: 1 },
      inadimplencia: { cobrancas: 3, devedores: 2, total: '175.00' },
      proporcao: { saldo_livre: 977, comprometido: 23 },
      ...(hoje as object),
    },
    proximos_eventos: [
      { id: 'e-1', titulo: 'Assembleia', inicio: '2026-12-05T19:00:00-03:00', categoria_nome: 'Reunião' },
    ],
    ultimos_comunicados: [],
    minhas_cobrancas: { em_aberto: vazio, atrasadas: vazio, em_validacao: vazio, proxima: null },
    ...resto,
  }
}

function abrir(caminho = '/') {
  return render(
    <MemoryRouter initialEntries={[caminho]}>
      <App />
    </MemoryRouter>,
  )
}

function abrirPainel(painel: unknown = completo()) {
  const chamadas = simularApi({ ...COMO_DIRETOR, 'GET /relatorios/dashboard/': painel })
  abrir()
  return chamadas
}

describe('Início completo', () => {
  it('o destaque traz o saldo livre, a barra da API, o comprometido e o acumulado', async () => {
    abrirPainel()
    const hoje = await screen.findByRole('region', { name: 'Hoje' })
    expect(within(hoje).getByText('Saldo livre hoje')).toBeInTheDocument()
    expect(within(hoje).getByText('R$ 43.771,50')).toBeInTheDocument()
    expect(within(hoje).getByText('R$ 1.050,00')).toBeInTheDocument()
    expect(within(hoje).getByText('R$ 44.821,50')).toBeInTheDocument()
    expect(within(hoje).getByRole('img', { name: '97,7% livre e 2,3% comprometido' })).toBeInTheDocument()
  })

  it('com outro mês escolhido, o acumulado sai do destaque e fica no cartão do mês', async () => {
    simularApi({
      ...COMO_DIRETOR,
      'GET /relatorios/dashboard/': completo(),
      'GET /relatorios/dashboard/?mes=2026-10': completo({
        mes: '2026-10',
        doMes: { saldo_acumulado: '900.00' },
      }),
    })
    abrir()
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Mês' }), '2026-10')
    const mes = screen.getByRole('region', { name: 'Números do mês' })
    expect(await within(mes).findByText('R$ 900,00')).toBeInTheDocument()
    const hoje = screen.getByRole('region', { name: 'Hoje' })
    expect(within(hoje).queryByText('Saldo acumulado')).not.toBeInTheDocument()
    expect(within(hoje).getByText('R$ 43.771,50')).toBeInTheDocument()
  })

  it('com o acumulado de hoje na API, o destaque o mostra em qualquer mês', async () => {
    const hoje = { saldo_acumulado: '44800.00' }
    simularApi({
      ...COMO_DIRETOR,
      'GET /relatorios/dashboard/': completo({ hoje }),
      'GET /relatorios/dashboard/?mes=2026-10': completo({
        mes: '2026-10',
        doMes: { saldo_acumulado: '900.00' },
        hoje,
      }),
    })
    abrir()
    const destaque = () => within(screen.getByRole('region', { name: 'Hoje' }))
    const escolhaDoMes = await screen.findByRole('combobox', { name: 'Mês' })
    expect(await destaque().findByText('R$ 44.800,00')).toBeInTheDocument()
    await userEvent.selectOptions(escolhaDoMes, '2026-10')
    const mes = screen.getByRole('region', { name: 'Números do mês' })
    expect(await within(mes).findByText('R$ 900,00')).toBeInTheDocument()
    expect(destaque().getByText('R$ 44.800,00')).toBeInTheDocument()
  })

  it('sem proporção, o anel e a barra somem e os valores ficam', async () => {
    abrirPainel(completo({ doMes: { proporcao: null }, hoje: { proporcao: null, saldo_livre: '-10.00' } }))
    const hoje = await screen.findByRole('region', { name: 'Hoje' })
    expect(within(hoje).getByText('-R$ 10,00')).toHaveClass('ds-destaque-valor--erro')
    expect(within(screen.getByRole('main')).queryByRole('img')).not.toBeInTheDocument()
    expect(screen.getByText('R$ 1.475,50')).toBeInTheDocument()
  })

  it('cada pendência tem o seu número e leva à tela já filtrada', async () => {
    abrirPainel()
    const hoje = await screen.findByRole('region', { name: 'Hoje' })
    const link = (nome: string) => within(hoje).getByRole('link', { name: nome })
    expect(link('Decidir: 4 na sua fila')).toHaveAttribute('href', '/fila')
    expect(link('Ver: 1 pagamento a validar')).toHaveAttribute('href', '/cobrancas?situacao=EM_VALIDACAO')
    expect(link('Ver: 2 entradas a validar')).toHaveAttribute('href', '/entradas?situacao=EM_VALIDACAO')
    expect(link('Ver: 2 aguardando prestação')).toHaveAttribute('href', '/saidas?fila=prestacao')
    expect(link('Ver: 3 cobranças inadimplentes')).toHaveAttribute('href', '/cobrancas?inadimplentes=1')
    expect(within(hoje).getByText('Gasto: 5 em análise no clube')).toBeInTheDocument()
    expect(within(hoje).getByText('R$ 125,50')).toBeInTheDocument()
    expect(within(hoje).getByText('R$ 350,00')).toBeInTheDocument()
    expect(within(hoje).getByText('1 em atraso, 1 em conferência')).toBeInTheDocument()
  })

  it('com a fila vazia, o botão é "Ver"', async () => {
    abrirPainel(completo({ hoje: { pendencias_de_aprovacao: { minha_fila: 0, por_tipo: [] } } }))
    expect(await screen.findByRole('link', { name: 'Ver: 0 na sua fila' })).toHaveAttribute('href', '/fila')
  })

  it('o evento mostra dia e hora sem o ano', async () => {
    abrirPainel()
    const eventos = await screen.findByRole('region', { name: 'Próximos eventos' })
    expect(within(eventos).getByText(/^\d{2}\/\d{2}, \d{2}:\d{2} · Reunião$/)).toBeInTheDocument()
  })

  it.each([
    ['admin', { ...ADMIN }, true],
    ['com cargo', { ...DIRETOR, tem_cargo: true }, true],
    ['sem cargo', { ...DIRETOR, tem_cargo: false }, false],
  ])('"Pedir gasto" no alto: %s', async (_, usuario, aparece) => {
    simularApi({
      ...COMO_DIRETOR,
      'GET /acesso/sessao/': { usuario },
      'GET /relatorios/dashboard/': completo(),
    })
    abrir()
    await screen.findByRole('region', { name: 'Hoje' })
    const link = within(screen.getByRole('main')).queryByRole('link', { name: 'Pedir gasto' })
    if (aparece) expect(link).toHaveAttribute('href', '/gastos/novo')
    else expect(link).toBeNull()
  })
})

const SEM_CARGO = { ...COMO_DIRETOR, 'GET /acesso/sessao/': { usuario: { ...DIRETOR, tem_cargo: false } } }

function basico(minhas: object = {}, naoLidas = 3) {
  return {
    tipo: 'BASICO',
    classificacao_pendente: true,
    minhas_cobrancas: { em_aberto: vazio, atrasadas: vazio, em_validacao: vazio, proxima: null, ...minhas },
    notificacoes_nao_lidas: naoLidas,
  }
}

describe('Início básico', () => {
  it('o destaque é a próxima cobrança, com o valor e o caminho para ela', async () => {
    const proxima = {
      id: 'c-9',
      descricao: 'Mensalidade de dezembro',
      valor: '95.00',
      vencimento: '2026-12-10',
    }
    const em_aberto = { quantidade: 1, total: '95.00' }
    simularApi({ ...SEM_CARGO, 'GET /relatorios/dashboard/': basico({ proxima, em_aberto }) })
    abrir()
    expect(await screen.findByText('Sua próxima cobrança · vence 10/12')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Olá, Bia Diretora.' })).toBeInTheDocument()
    expect(screen.getByText('R$ 95,00')).toHaveClass('ds-destaque-valor')
    expect(screen.getByText('Mensalidade de dezembro')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Abrir cobrança' })).toHaveAttribute('href', '/cobrancas/c-9')
  })

  it.each([
    [
      'atrasadas',
      { atrasadas: { quantidade: 2, total: '190.00' }, em_aberto: { quantidade: 1, total: '95.00' } },
      'Cobranças atrasadas',
      'R$ 190,00',
    ],
    ['em aberto', { em_aberto: { quantidade: 1, total: '95.00' } }, 'Cobranças em aberto', 'R$ 95,00'],
    ['nada devido', {}, 'Suas cobranças', 'Você está em dia'],
  ])('sem próxima cobrança, com %s', async (_, minhas, rotulo, valor) => {
    simularApi({ ...SEM_CARGO, 'GET /relatorios/dashboard/': basico(minhas) })
    abrir()
    expect(await screen.findByText(rotulo)).toBeInTheDocument()
    expect(screen.getByText(valor)).toHaveClass('ds-destaque-valor')
    expect(screen.queryByRole('link', { name: 'Abrir cobrança' })).not.toBeInTheDocument()
  })

  it('com próxima cobrança, a linha ainda diz quanto há em aberto e em atraso', async () => {
    const proxima = { id: 'c-9', descricao: 'Mensalidade', valor: '95.00', vencimento: '2026-12-10' }
    const minhas = {
      proxima,
      em_aberto: { quantidade: 1, total: '95.00' },
      atrasadas: { quantidade: 2, total: '190.00' },
    }
    simularApi({ ...SEM_CARGO, 'GET /relatorios/dashboard/': basico(minhas) })
    abrir()
    const linha = await screen.findByRole('region', { name: 'Minhas cobranças' })
    expect(within(linha).getByText('1 em aberto (R$ 95,00), 2 atrasadas (R$ 190,00)')).toBeInTheDocument()
  })

  it('sem nada por ler, a linha das notificações diz isso', async () => {
    simularApi({ ...SEM_CARGO, 'GET /relatorios/dashboard/': basico({}, 0) })
    abrir()
    expect(await screen.findByText('Nenhuma notificação não lida')).toBeInTheDocument()
  })
})

describe('carregando, vazio e erro do Início', () => {
  it('enquanto o painel não chega, há um esqueleto dito a quem ouve a tela', async () => {
    let entregar: (resposta: Response) => void = () => undefined
    // Nasce antes de abrir: a frase pode aparecer antes de o site pedir o painel, e a entrega se perderia.
    const resposta = new Promise<Response>((resolver) => {
      entregar = resolver
    })
    simularApi({ ...COMO_DIRETOR })
    const simulado = globalThis.fetch
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) =>
      url.includes('/relatorios/dashboard/') ? resposta : simulado(url, init),
    )
    abrir()
    expect(await screen.findByText('Carregando o painel…')).toBeInTheDocument()
    entregar(new Response(JSON.stringify(completo())))
    expect(await screen.findByRole('region', { name: 'Hoje' })).toBeInTheDocument()
    expect(screen.queryByText('Carregando o painel…')).not.toBeInTheDocument()
  })

  it('cada lista vazia diz o que falta', async () => {
    abrirPainel(completo({ proximos_eventos: [] as unknown as object }))
    expect(await screen.findByText('Nenhum evento publicado pela frente.')).toBeInTheDocument()
    expect(screen.getByText('Nenhum comunicado publicado.')).toBeInTheDocument()
  })

  it('a falha oferece tentar de novo, e o painel aparece', async () => {
    let falhar = true
    simularApi({
      ...COMO_DIRETOR,
      'GET /relatorios/dashboard/': () =>
        falhar ? [500, { error: { code: 'INTERNAL_ERROR', message: 'x', details: null } }] : completo(),
    })
    abrir()
    expect(await screen.findByText(/não foi possível carregar o painel/i)).toBeInTheDocument()
    expect(screen.queryByText('Carregando o painel…')).not.toBeInTheDocument()
    falhar = false
    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByRole('region', { name: 'Hoje' })).toBeInTheDocument()
    expect(screen.queryByText(/não foi possível carregar o painel/i)).not.toBeInTheDocument()
  })

  it('se só a troca de mês falha, o painel anterior fica na tela', async () => {
    simularApi({
      ...COMO_DIRETOR,
      'GET /relatorios/dashboard/': completo(),
      'GET /relatorios/dashboard/?mes=2026-10': [500, { error: { code: 'INTERNAL_ERROR', message: 'x' } }],
    })
    abrir()
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Mês' }), '2026-10')
    expect(await screen.findByText(/não foi possível carregar o painel/i)).toBeInTheDocument()
    expect(screen.getByText('R$ 43.771,50')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Mês' })).toHaveValue('2026-11')
  })
})

describe('telas abertas pelo Início já filtradas pela situação', () => {
  it.each([
    ['/cobrancas?situacao=EM_VALIDACAO', '/financeiro/cobrancas/', 'situacao=EM_VALIDACAO'],
    ['/entradas?situacao=EM_VALIDACAO', '/financeiro/entradas/', 'situacao=EM_VALIDACAO'],
  ])('%s', async (caminho, rota, filtro) => {
    const chamadas = simularApi({ ...COMO_DIRETOR })
    abrir(caminho)
    await waitFor(() => {
      const listas = chamadas.filter((c) => c.caminho.startsWith(rota) && !c.caminho.includes('resumo'))
      expect(listas.length).toBeGreaterThan(0)
      expect(listas.every((c) => c.caminho.includes(filtro))).toBe(true)
    })
  })

  it.each([
    ['/cobrancas?situacao=EM_VALIDACAO', 'Cobranças', '/financeiro/cobrancas/', 'EM_VALIDACAO'],
    ['/cobrancas?inadimplentes=1', 'Cobranças', '/financeiro/cobrancas/', 'inadimplentes'],
    ['/entradas?situacao=EM_VALIDACAO', 'Entradas', '/financeiro/entradas/', 'EM_VALIDACAO'],
    ['/saidas?fila=prestacao', 'Saídas e gastos', '/financeiro/saidas/', 'pendentes_prestacao'],
    ['/lancamentos?de=2026-11-01', 'Lançamentos', '/financeiro/lancamentos/', 'de=2026'],
  ])('em %s, o clique no item do menu limpa o filtro', async (caminho, item, rota, filtro) => {
    const chamadas = simularApi({ ...COMO_DIRETOR })
    const listas = () =>
      chamadas.map((c) => c.caminho).filter((c) => c.startsWith(rota) && !c.includes('resumo'))
    abrir(caminho)
    await waitFor(() => expect(listas().at(-1)).toContain(filtro))
    await userEvent.click(await screen.findByRole('link', { name: item }))
    await waitFor(() => expect(listas().at(-1)).not.toContain(filtro))
  })

  it('limpar o filtro pelo menu não apaga o que está sendo digitado na tela', async () => {
    simularApi({
      ...COMO_DIRETOR,
      'GET /permissoes/minhas/': {
        cargo: { id: 'ca-1', nome: 'Diretor', ativo: true },
        setores: [],
        permissoes: [{ codigo: 'cobrancas.criar', nome: 'Criar', origens: [] }],
      },
    })
    abrir('/cobrancas?inadimplentes=1')
    const formulario = await screen.findByRole('form', { name: 'Nova cobrança avulsa' })
    await userEvent.type(within(formulario).getByLabelText('Descrição'), 'Uniforme')
    await userEvent.click(screen.getByRole('link', { name: 'Cobranças' }))
    expect(screen.getByRole('checkbox', { name: /só inadimplentes/i })).not.toBeChecked()
    expect(within(formulario).getByLabelText('Descrição')).toHaveValue('Uniforme')
  })

  it('situação que não existe é ignorada', async () => {
    const chamadas = simularApi({ ...COMO_DIRETOR })
    abrir('/cobrancas?situacao=QUALQUER')
    await waitFor(() => {
      expect(chamadas.some((c) => c.caminho.startsWith('/financeiro/cobrancas/'))).toBe(true)
    })
    expect(chamadas.some((c) => c.caminho.includes('QUALQUER'))).toBe(false)
  })
})
