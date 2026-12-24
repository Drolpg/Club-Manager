import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import App from './App'
import { ADMIN, DIRETOR, SEM_GOOGLE, simularApi } from './test/api'

const COMO_DIRETOR = {
  'GET /acesso/sessao/': { usuario: { ...DIRETOR, tem_cargo: true } },
  'GET /permissoes/minhas/': { cargo: { id: 'ca-1', nome: 'Diretor', ativo: true }, setores: [], permissoes: [] },
  'GET /notificacoes/resumo/': { nao_lidas: 0, mais_recente_id: null },
  ...SEM_GOOGLE,
}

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
      'GET /relatorios/dashboard/?mes=2026-10': completo({ mes: '2026-10', doMes: { saldo_acumulado: '900.00' } }),
    })
    abrir()
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Mês' }), '2026-10')
    const mes = screen.getByRole('region', { name: 'Números do mês' })
    expect(await within(mes).findByText('R$ 900,00')).toBeInTheDocument()
    const hoje = screen.getByRole('region', { name: 'Hoje' })
    expect(within(hoje).queryByText('Saldo acumulado')).not.toBeInTheDocument()
    expect(within(hoje).getByText('R$ 43.771,50')).toBeInTheDocument()
  })

  it('sem proporção, o anel e a barra somem e os valores ficam', async () => {
    abrirPainel(completo({ doMes: { proporcao: null }, hoje: { proporcao: null, saldo_livre: '-10.00' } }))
    const hoje = await screen.findByRole('region', { name: 'Hoje' })
    expect(within(hoje).getByText('R$ -10,00')).toHaveClass('ds-destaque-valor--erro')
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

  it('situação que não existe é ignorada', async () => {
    const chamadas = simularApi({ ...COMO_DIRETOR })
    abrir('/cobrancas?situacao=QUALQUER')
    await waitFor(() => {
      expect(chamadas.some((c) => c.caminho.startsWith('/financeiro/cobrancas/'))).toBe(true)
    })
    expect(chamadas.some((c) => c.caminho.includes('QUALQUER'))).toBe(false)
  })
})
