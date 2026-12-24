import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { ADMIN, SEM_GOOGLE, simularApi } from './test/api'

const VAZIA = { itens: [], tem_mais: false }
const PERMISSOES = ['entradas.registrar', 'cobrancas.criar'].map((codigo) => ({
  codigo,
  nome: codigo,
  origens: [],
}))
const BASE = {
  'GET /acesso/sessao/': { usuario: { ...ADMIN, tem_cargo: true } },
  'GET /permissoes/minhas/': { cargo: null, setores: [], permissoes: PERMISSOES },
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

const vemAntes = (a: Element, b: Element) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)

describe('volta', () => {
  it('o link de voltar fica acima do título, separado das ações da tela', async () => {
    simularApi({ ...BASE, 'GET /acesso/convites/': [] })
    abrir('/admin/convites')
    const voltar = await screen.findByRole('link', { name: 'Voltar' })
    expect(voltar).toHaveAttribute('href', '/')
    expect(vemAntes(voltar, screen.getByRole('heading', { level: 1, name: 'Convites' }))).toBe(true)
    const acoes = screen.getByRole('button', { name: 'Gerar convite' }).parentElement as HTMLElement
    expect(within(acoes).queryByRole('link', { name: 'Voltar' })).not.toBeInTheDocument()
  })
})

describe('Saídas e gastos', () => {
  it('traz o caixa no destaque, as filas como opções e o pedido como botão', async () => {
    simularApi({
      ...BASE,
      'GET /financeiro/caixa/': {
        total_entradas_validadas: '2000.00',
        total_saidas_liquidadas: '450.00',
        total_comprometido: '300.00',
      },
      'GET /financeiro/referencias-gastos/': {
        categorias_saida: [],
        categorias_entrada: [],
        setores: [],
        aprovadores_gastos: [],
        diretores_ativos: [],
        precisa_indicar_aprovador: false,
        aprovadores_elegiveis: [],
      },
      'GET /financeiro/saidas/?limite=20': VAZIA,
      'GET /financeiro/saidas/?atrasadas=1&limite=20': VAZIA,
      'GET /financeiro/estornos/?limite=20': VAZIA,
    })
    abrir('/saidas')
    expect(await screen.findByRole('region', { name: 'Visão do caixa' })).toHaveClass('ds-destaque')
    const filas = screen.getByRole('group', { name: 'Filas operacionais' })
    expect(within(filas).getByRole('button', { name: 'Todas', pressed: true })).toBeInTheDocument()
    await userEvent.click(within(filas).getByRole('button', { name: 'Em atraso', pressed: false }))
    expect(within(filas).getByRole('button', { name: 'Em atraso', pressed: true })).toBeInTheDocument()
    const pedir = within(screen.getByRole('main')).getByRole('link', { name: 'Pedir gasto' })
    expect(pedir).toHaveClass('ds-botao--primario')
  })
})

describe('Entradas sem devedor', () => {
  it('cada entrada separa a origem, o contexto e o valor', async () => {
    const entrada = {
      id: 'e-1',
      tipo: 'SEM_DEVEDOR',
      categoria_id: 'c-1',
      categoria_nome: 'Patrocínios',
      saida_id: null,
      valor: '1340.50',
      data: '2026-11-21',
      origem: 'Loja do clube',
      evidencia_texto: '',
      comprovante_disponivel: false,
      comprovante_nome: '',
      registrada_por: { id: 'u-0', nome: 'Ana Admin' },
      situacao: 'VALIDADA',
      decidido_por: null,
      motivo_texto: '',
      decisao_texto: '',
      registrada_em: '2026-11-21T10:00:00-03:00',
      decidido_em: null,
      estorno: null,
      acoes: [],
    }
    simularApi({
      ...BASE,
      'GET /financeiro/categorias/?natureza=ENTRADA': [],
      'GET /financeiro/entradas/?limite=20': { itens: [entrada], tem_mais: false },
      'GET /financeiro/entradas/resumo/': { quantidade: 2, total: '1500.00' },
    })
    abrir('/entradas')
    const item = (await screen.findByText('Loja do clube')).closest('li') as HTMLElement
    expect(item).toHaveClass('ds-cartao')
    expect(within(item).getByText('Patrocínios · 21/11/2026')).toBeInTheDocument()
    expect(within(item).getByText('R$ 1.340,50')).toHaveClass('ds-linha-valor')
    const formulario = screen.getByRole('form', { name: 'Registrar entrada' })
    expect(within(formulario).getByRole('heading', { level: 2 })).toHaveTextContent('Registrar entrada')
  })
})

describe('Cobranças', () => {
  it('os dois formulários têm título de cartão e o botão de enviar no fim', async () => {
    simularApi({
      ...BASE,
      'GET /financeiro/categorias/?natureza=ENTRADA': [],
      'GET /financeiro/chaves-pix/': [],
      'GET /financeiro/pessoas/?finalidade=devedor': [],
      'GET /financeiro/cobrancas/?limite=20': VAZIA,
    })
    abrir('/cobrancas')
    for (const nome of ['Nova cobrança avulsa', 'Cobrança em lote']) {
      const formulario = await screen.findByRole('form', { name: nome })
      expect(within(formulario).getByRole('heading', { level: 2, name: nome })).toHaveClass('ds-cartao-titulo')
      expect(formulario.lastElementChild?.querySelector('button')).toHaveAttribute('type', 'submit')
    }
  })
})
