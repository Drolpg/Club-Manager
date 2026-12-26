import { screen, within } from '@testing-library/react'
import user from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir } from './test/abrir'
import { DIRETOR, SEM_GOOGLE, simularApi } from './test/api'

const userEvent = user.setup({ delay: null })
const vazio = { quantidade: 0, total: '0.00' }

function painel(hoje: object = {}, mes = '2026-11', acumuladoDoMes = '44821.50') {
  return {
    tipo: 'COMPLETO',
    mes,
    meses: { de: '2026-10', ate: '2026-11' },
    do_mes: {
      entradas: '0.00',
      saidas: '0.00',
      resultado: '0.00',
      saldo_acumulado: acumuladoDoMes,
      a_receber: vazio,
      proporcao: null,
    },
    hoje: {
      data: '2026-11-28',
      saldo_acumulado: '44821.50',
      comprometido: '1050.00',
      saldo_livre: '43771.50',
      pendencias_de_validacao: {
        pagamentos: { quantidade: 1, total: '0.10' },
        entradas: { quantidade: 2, total: '0.20' },
      },
      pendencias_de_aprovacao: { minha_fila: 0, por_tipo: [] },
      prestacoes_pendentes: { aguardando: 0, em_atraso: 0, em_conferencia: 0 },
      inadimplencia: { cobrancas: 0, devedores: 0, total: '0.00' },
      proporcao: null,
      ...hoje,
    },
    proximos_eventos: [],
    ultimos_comunicados: [],
    minhas_cobrancas: { em_aberto: vazio, atrasadas: vazio, em_validacao: vazio, proxima: null },
  }
}

afterEach(() => vi.unstubAllGlobals())

async function abrirSaldo(inicial: object, outubro?: object) {
  simularApi({
    'GET /acesso/sessao/': { usuario: { ...DIRETOR, tem_cargo: true } },
    'GET /permissoes/minhas/': {
      cargo: { id: 'ca-1', nome: 'Diretor', ativo: true },
      setores: [],
      permissoes: [],
    },
    'GET /relatorios/dashboard/': inicial,
    'GET /relatorios/dashboard/?mes=2026-10': outubro,
    ...SEM_GOOGLE,
  })
  abrir('/')
  await screen.findByText('Saldo livre hoje')
}

const caixa = () => screen.getByRole('group', { name: 'Saldo de hoje' })
const saldo = () => within(caixa())

async function escolherOutubro() {
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Mês' }), '2026-10')
  await within(screen.getByRole('region', { name: 'Números do mês' })).findByText('R$ 900,00')
}

describe('saldo no Início', () => {
  it('mostra a conta: o acumulado, menos o comprometido, igual ao livre em destaque', async () => {
    await abrirSaldo(painel())
    expect(caixa().textContent).toMatch(
      /Saldo acumulado.*R\$ 44\.821,50.*menos.*Comprometido.*R\$ 1\.050,00.*igual a.*Saldo livre hoje.*R\$ 43\.771,50/,
    )
    expect(saldo().getByText('R$ 43.771,50')).toHaveClass('ds-destaque-valor')
  })

  it('soma os dois totais pendentes em centavos e leva a cada lista', async () => {
    await abrirSaldo(painel())
    expect(saldo().getByText('Esperando validação')).toBeInTheDocument()
    expect(saldo().getByText('R$ 0,30')).toBeInTheDocument()
    expect(saldo().getByRole('link', { name: '1 pagamento a conferir' })).toHaveAttribute(
      'href',
      '/cobrancas?situacao=EM_VALIDACAO',
    )
    expect(saldo().getByRole('link', { name: '2 entradas a conferir' })).toHaveAttribute(
      'href',
      '/entradas?situacao=EM_VALIDACAO',
    )
  })

  it('só com pagamentos pendentes, não leva às entradas', async () => {
    const pagamentos = { quantidade: 2, total: '80.00' }
    await abrirSaldo(painel({ pendencias_de_validacao: { pagamentos, entradas: vazio } }))
    expect(saldo().getByRole('link', { name: '2 pagamentos a conferir' })).toBeInTheDocument()
    expect(saldo().queryByRole('link', { name: /entrada/ })).not.toBeInTheDocument()
  })

  it('sem nada pendente, a linha some', async () => {
    await abrirSaldo(painel({ pendencias_de_validacao: { pagamentos: vazio, entradas: vazio } }))
    expect(saldo().queryByText('Esperando validação')).not.toBeInTheDocument()
  })

  it('aceita saldo negativo e valor grande', async () => {
    await abrirSaldo(
      painel({
        saldo_acumulado: '-1234567890.12',
        comprometido: '9999999999.99',
        saldo_livre: '-11234567890.11',
      }),
    )
    expect(saldo().getByText('-R$ 1.234.567.890,12')).toBeInTheDocument()
    expect(saldo().getByText('-R$ 11.234.567.890,11')).toHaveClass('ds-destaque-valor--erro')
  })

  it('no mês passado, a conta segue a de hoje, e não a do mês', async () => {
    await abrirSaldo(painel(), painel({}, '2026-10', '900.00'))
    await escolherOutubro()
    expect(saldo().getByText('R$ 44.821,50')).toBeInTheDocument()
    expect(saldo().queryByText('R$ 900,00')).not.toBeInTheDocument()
  })

  it('diz de quando é o acumulado do mês: até hoje ou no fim do mês que passou', async () => {
    await abrirSaldo(painel(), painel({}, '2026-10', '900.00'))
    const doMes = within(screen.getByRole('region', { name: 'Números do mês' }))
    expect(doMes.getByText('Saldo acumulado, até hoje')).toBeInTheDocument()
    await escolherOutubro()
    expect(doMes.getByText('Saldo acumulado, no fim do mês')).toBeInTheDocument()
  })

  it('sem o acumulado de hoje na API, o mês passado não ganha uma conta errada', async () => {
    const semAcumulado = { saldo_acumulado: undefined }
    await abrirSaldo(painel(semAcumulado), painel(semAcumulado, '2026-10', '900.00'))
    await escolherOutubro()
    expect(caixa().textContent).not.toMatch(/Saldo acumulado|menos|igual a/)
    expect(saldo().getByText('Comprometido')).toBeInTheDocument()
    expect(saldo().getByText('R$ 43.771,50')).toBeInTheDocument()
  })
})
