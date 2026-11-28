import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MARCA_PADRAO_NEUTRA } from './api/marca'
import App from './App'
import { DIRETOR, SEM_GOOGLE, simularApi } from './test/api'

const RESUMO = { 'GET /notificacoes/resumo/': { nao_lidas: 0, mais_recente_id: null } }
const COMO_DIRETOR = {
  'GET /acesso/sessao/': { usuario: { ...DIRETOR, tem_cargo: true } },
  'GET /permissoes/minhas/': {
    cargo: { id: 'ca-1', nome: 'Tesoureiro', ativo: true },
    setores: [],
    permissoes: [],
  },
  ...SEM_GOOGLE,
  ...RESUMO,
}

function painelDashboard(overrides?: { saldoAcumulado?: string; saldoLivre?: string }) {
  return {
    tipo: 'COMPLETO',
    mes: '2026-11',
    meses: { de: '2026-09', ate: '2026-11' },
    do_mes: {
      entradas: '1200.00',
      saidas: '300.00',
      resultado: '900.00',
      saldo_acumulado: overrides?.saldoAcumulado ?? '1500.00',
      a_receber: { quantidade: 1, total: '100.00' },
    },
    hoje: {
      data: '2026-11-22',
      comprometido: '500.00',
      saldo_livre: overrides?.saldoLivre ?? '1000.00',
      pendencias_de_validacao: {
        pagamentos: { quantidade: 0, total: '0.00' },
        entradas: { quantidade: 0, total: '0.00' },
      },
      pendencias_de_aprovacao: { minha_fila: 2, por_tipo: [] },
      prestacoes_pendentes: { aguardando: 0, em_atraso: 0, em_conferencia: 0 },
      inadimplencia: { cobrancas: 0, devedores: 0, total: '0.00' },
    },
    proximos_eventos: [],
    ultimos_comunicados: [],
    minhas_cobrancas: {
      em_aberto: { quantidade: 0, total: '0.00' },
      atrasadas: { quantidade: 0, total: '0.00' },
      em_validacao: { quantidade: 0, total: '0.00' },
      proxima: null,
    },
  }
}

function abrir(caminho: string) {
  return render(
    <MemoryRouter initialEntries={[caminho]}>
      <App />
    </MemoryRouter>,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('CP4: Dashboard e Aprovações', () => {
  it('exibe nome do clube no h1, barras proporcionais e omite Total movimentado', async () => {
    simularApi({
      ...COMO_DIRETOR,
      'GET /marca/': {
        ...MARCA_PADRAO_NEUTRA,
        nome_do_clube: 'Atlético Modelo',
      },
      'GET /relatorios/dashboard/': painelDashboard(),
    })

    abrir('/')

    expect(await screen.findByRole('heading', { level: 1, name: 'Atlético Modelo' })).toBeInTheDocument()
    expect(await screen.findByText(/Proporção do mês: Entradas 80% e Saídas 20%/)).toBeInTheDocument()
    expect(screen.queryByText(/Total movimentado/i)).not.toBeInTheDocument()
    expect(screen.getByText(/Composição do saldo: 67% livre e 33% comprometido/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver calendário' })).toHaveAttribute('href', '/eventos')
  })

  it('oculta Composição do saldo quando saldo livre é negativo ou saldo acumulado <= 0', async () => {
    simularApi({
      ...COMO_DIRETOR,
      'GET /relatorios/dashboard/': painelDashboard({ saldoAcumulado: '400.00', saldoLivre: '-100.00' }),
    })

    const { unmount } = abrir('/')
    expect(await screen.findByText(/Proporção do mês/)).toBeInTheDocument()
    expect(screen.queryByText(/Composição do saldo/)).not.toBeInTheDocument()
    unmount()

    simularApi({
      ...COMO_DIRETOR,
      'GET /relatorios/dashboard/': painelDashboard({ saldoAcumulado: '0.00', saldoLivre: '100.00' }),
    })

    abrir('/')
    expect(await screen.findByText(/Proporção do mês/)).toBeInTheDocument()
    expect(screen.queryByText(/Composição do saldo/)).not.toBeInTheDocument()
  })

  it('exibe subtítulo, selo de contagem e tabela responsiva na Fila de pendências', async () => {
    simularApi({
      ...COMO_DIRETOR,
      'GET /aprovacoes/fila/': [
        {
          id: 's-1',
          tipo: 'teste.pedido',
          tipo_nome: 'Pedido de teste',
          situacao: 'EM_ANALISE',
          solicitante: { id: 'u-1', nome: 'Bia Diretora' },
          resumo: 'Compra de redes',
          valor: '250.00',
          numero_da_versao_atual: 1,
          aguardando_desde: '2026-11-10T09:00:00-03:00',
          criada_em: '2026-11-10T09:00:00-03:00',
          atualizada_em: '2026-11-10T09:00:00-03:00',
        },
      ],
    })

    abrir('/fila')

    expect(
      await screen.findByText('Solicitações aguardando sua decisão, da mais antiga para a mais recente.'),
    ).toBeInTheDocument()
    expect(await screen.findByText(/1 em análise/)).toBeInTheDocument()
    const celula = screen.getByRole('cell', { name: 'Compra de redes' })
    expect(celula).toHaveAttribute('data-label', 'Solicitação')
    expect(celula).toHaveAttribute('data-principal', 'true')
  })

  it('atualiza contagem de BarraDeFiltros em /solicitacoes', async () => {
    simularApi({
      ...COMO_DIRETOR,
      'GET /aprovacoes/tipos/': [{ codigo: 'teste.pedido', nome: 'Pedido de teste', tem_valor: true }],
      'GET /aprovacoes/solicitacoes/?limite=20': { itens: [], tem_mais: false },
      'GET /aprovacoes/solicitacoes/?limite=20&situacao=APROVADA': { itens: [], tem_mais: false },
      'GET /aprovacoes/solicitacoes/?limite=20&situacao=APROVADA&minhas=1': {
        itens: [],
        tem_mais: false,
      },
    })
    const user = userEvent.setup()

    abrir('/solicitacoes')

    expect(await screen.findByText('Nenhuma solicitação encontrada.')).toBeInTheDocument()
    expect(screen.getByText('Filtros')).toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('Situação'), 'APROVADA')
    expect(screen.getByText('Filtros (1 ativo)')).toBeInTheDocument()

    await user.click(screen.getByLabelText('Só as minhas'))
    expect(screen.getByText('Filtros (2 ativos)')).toBeInTheDocument()
  })

  it('aplica variantes aprovadas e variante do Confirmar em AcoesDaSolicitacao', async () => {
    simularApi({
      ...COMO_DIRETOR,
      'GET /aprovacoes/solicitacoes/s-10/': {
        id: 's-10',
        tipo: 'teste.pedido',
        tipo_nome: 'Pedido de teste',
        situacao: 'EM_ANALISE',
        tem_valor: true,
        solicitante: { id: 'u-1', nome: 'Bia Diretora' },
        aprovador_indicado: null,
        numero_da_versao_atual: 1,
        versoes: [
          {
            numero: 1,
            resumo: 'Compra teste',
            valor: '100.00',
            autor: { id: 'u-1', nome: 'Bia Diretora' },
            criada_em: '2026-11-10T09:00:00-03:00',
            justificativa: '',
            conteudo: {},
            decisao: null,
          },
        ],
        acoes: ['aprovar', 'contestar', 'recusar', 'retirar', 'cancelar'],
      },
      'GET /aprovacoes/solicitacoes/s-10/historico/': [],
      'GET /aprovacoes/motivos/?tipo_de_decisao=solicitacao.aprovar': [],
      'GET /aprovacoes/motivos/?tipo_de_decisao=solicitacao.recusar': [],
    })
    const user = userEvent.setup()

    abrir('/solicitacoes/s-10')

    expect(await screen.findByRole('button', { name: 'Aprovar' })).toHaveClass('ds-botao--primario')
    expect(screen.getByRole('button', { name: 'Contestar' })).toHaveClass('ds-botao--secundario')
    expect(screen.getByRole('button', { name: 'Recusar' })).toHaveClass('ds-botao--perigo')
    expect(screen.getByRole('button', { name: 'Retirar' })).toHaveClass('ds-botao--perigo')
    expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveClass('ds-botao--perigo')

    await user.click(screen.getByRole('button', { name: 'Recusar' }))
    const formRecusar = screen.getByRole('form', { name: 'Recusar' })
    expect(within(formRecusar).getByRole('button', { name: 'Confirmar' })).toHaveClass('ds-botao--perigo')
    expect(within(formRecusar).getByRole('button', { name: 'Fechar' })).toHaveClass('ds-botao--secundario')

    await user.click(screen.getByRole('button', { name: 'Aprovar' }))
    const formAprovar = screen.getByRole('form', { name: 'Aprovar' })
    expect(within(formAprovar).getByRole('button', { name: 'Confirmar' })).toHaveClass('ds-botao--primario')
  })
})
