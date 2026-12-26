import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import user from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Campo } from './componentes'
import { EXPLICACAO_DO_RELATORIO, EXPLICACOES } from './explicacoes'
import { abrir } from './test/abrir'
import { DIRETOR, simularApi } from './test/api'
import {
  AGORA,
  BIA,
  COMO_ADMIN,
  REFERENCIAS_DE_GASTOS,
  VAZIA,
  detalheDaCobranca,
  detalheDaSaida,
  recorrencia,
} from './test/dados'
import { Informacao, Modal } from './ui'

const userEvent = user.setup({ delay: null })
const COMPROMETIDO = EXPLICACOES.comprometido.texto

afterEach(() => vi.unstubAllGlobals())

const icone = (campo: string) => screen.getByRole('button', { name: `O que é ${campo}?` })
const balao = () => screen.queryByRole('tooltip')

function abrirUm() {
  render(
    <>
      <Informacao sobre="comprometido" />
      <button type="button">Fora</button>
    </>,
  )
  return icone('Comprometido')
}

describe('ícone de informação', () => {
  it('tem nome e descrição para o leitor de tela mesmo fechado', () => {
    const botao = abrirUm()
    expect(botao).toHaveAccessibleDescription(COMPROMETIDO)
    expect(botao).toHaveAttribute('type', 'button')
    expect(balao()).not.toBeInTheDocument()
  })

  it('o mouse mostra ao passar e esconde ao sair', async () => {
    const botao = abrirUm()
    await userEvent.hover(botao)
    expect(balao()).toHaveTextContent(COMPROMETIDO)
    await userEvent.unhover(botao)
    await waitFor(() => expect(balao()).not.toBeInTheDocument())
  })

  it('o mouse vai do ícone ao texto sem ele sumir', async () => {
    const botao = abrirUm()
    await userEvent.hover(botao)
    const texto = screen.getByRole('tooltip')
    await userEvent.unhover(botao)
    await userEvent.hover(texto)
    await new Promise((seguir) => setTimeout(seguir, 400))
    expect(balao()).toBeInTheDocument()
    await userEvent.unhover(texto)
    await waitFor(() => expect(balao()).not.toBeInTheDocument())
  })

  it('o teclado mostra ao chegar, Esc esconde e o foco fica no ícone', async () => {
    const botao = abrirUm()
    await userEvent.tab()
    expect(botao).toHaveFocus()
    expect(balao()).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(balao()).not.toBeInTheDocument()
    expect(botao).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    expect(balao()).toBeInTheDocument()
    await userEvent.tab()
    expect(balao()).not.toBeInTheDocument()
  })

  it('Esc fecha o que o mouse abriu, e não o diálogo em volta', async () => {
    const fechar = vi.fn()
    render(
      <Modal aberto titulo="Diálogo" aoFechar={fechar}>
        <Informacao sobre="comprometido" />
      </Modal>,
    )
    await userEvent.hover(icone('Comprometido'))
    await userEvent.keyboard('{Escape}')
    expect(balao()).not.toBeInTheDocument()
    expect(fechar).not.toHaveBeenCalled()
    await userEvent.keyboard('{Escape}')
    expect(fechar).toHaveBeenCalledTimes(1)
  })

  it('o toque abre, e tocar de novo ou fora fecha', async () => {
    const botao = abrirUm()
    const tocar = (alvo: Element) => userEvent.pointer({ keys: '[TouchA]', target: alvo })
    await tocar(botao)
    expect(balao()).toBeInTheDocument()
    await tocar(botao)
    expect(balao()).not.toBeInTheDocument()
    await tocar(botao)
    expect(balao()).toBeInTheDocument()
    await tocar(screen.getByRole('button', { name: 'Fora' }))
    expect(balao()).not.toBeInTheDocument()
  })

  it('clicar com o mouse não esconde o texto que ele já mostrava', async () => {
    const botao = abrirUm()
    await userEvent.click(botao)
    expect(balao()).toBeInTheDocument()
  })

  it.each([
    ['em cima do ícone, sem tapar o valor', 300, '254px'],
    ['embaixo, quando em cima não cabe', 20, '50px'],
  ])('fica %s', async (_, topo, esperado) => {
    const botao = abrirUm()
    Object.defineProperty(document.documentElement, 'clientHeight', { value: 800, configurable: true })
    vi.spyOn(botao, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, topo, 24, 24))
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(40)
    await userEvent.hover(botao)
    expect(screen.getByRole('tooltip').style.top).toBe(esperado)
    vi.restoreAllMocks()
    Reflect.deleteProperty(document.documentElement, 'clientHeight')
  })

  it('fica fora do cartão e da tabela, e dentro da janela', async () => {
    render(
      <div data-testid="cartao" style={{ overflow: 'hidden' }}>
        <Informacao sobre="comprometido" />
      </div>,
    )
    const botao = icone('Comprometido')
    Object.defineProperty(document.documentElement, 'clientWidth', { value: 375, configurable: true })
    vi.spyOn(botao, 'getBoundingClientRect').mockReturnValue(new DOMRect(350, 100, 24, 24))
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(288)
    await userEvent.hover(botao)
    const texto = screen.getByRole('tooltip')
    expect(screen.getByTestId('cartao')).not.toContainElement(texto)
    expect(texto.style.left).toBe('79px')
    fireEvent.scroll(window)
    expect(balao()).toBeInTheDocument()
    vi.restoreAllMocks()
    Reflect.deleteProperty(document.documentElement, 'clientWidth')
  })

  it('no campo, não entra no nome dele nem envia o formulário', async () => {
    const enviar = vi.fn()
    render(
      <form onSubmit={enviar}>
        <Campo rotulo="Origem" explicacao="origem" dica="Dica" value="" aoMudar={vi.fn()} />
      </form>,
    )
    expect(screen.getByLabelText('Origem')).toHaveAccessibleName('Origem')
    expect(screen.getByLabelText('Origem')).toHaveAccessibleDescription('Dica')
    await userEvent.click(icone('Origem'))
    expect(enviar).not.toHaveBeenCalled()
    expect(balao()).toHaveTextContent(EXPLICACOES.origem.texto)
  })
})

describe('catálogo', () => {
  const telas = Object.values(
    import.meta.glob<string>(['./**/*.{ts,tsx}', '!./**/*.test.tsx', '!./explicacoes.ts'], {
      query: '?raw',
      import: 'default',
      eager: true,
    }),
  ).join('\n')

  it.each(Object.entries(EXPLICACOES))('%s tem até duas frases e aparece em alguma tela', (chave, item) => {
    expect(item.campo).not.toBe('')
    expect(item.texto).toMatch(/\.$/)
    expect(item.texto.match(/[.!?](\s|$)/g)?.length).toBeLessThanOrEqual(2)
    const doRelatorio = Object.values<string | undefined>(EXPLICACAO_DO_RELATORIO).includes(chave)
    expect(doRelatorio || new RegExp(`['"]${chave}['"]`).test(telas)).toBe(true)
  })
})

// Os ícones de cada tela, na ordem em que aparecem.
const nomes = (dentro: HTMLElement = document.body) =>
  within(dentro)
    .queryAllByRole('button', { name: /^O que é / })
    .map((botao) => botao.getAttribute('aria-label')?.replace(/^O que é (.*)\?$/, '$1'))

async function abrirAcao(acao: string) {
  await userEvent.click(await screen.findByRole('button', { name: acao }))
  return screen.getByRole('form', { name: acao })
}

describe('nas telas', () => {
  it.each([
    ['Isentar', 'isentar'],
    ['Cancelar', 'cancelar'],
    ['Perdoar', 'perdoar'],
    ['Renegociar', 'renegociar'],
    ['Estornar', 'estornar'],
  ])('a cobrança explica %s no formulário', async (nome, acao) => {
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/cobrancas/c-1/': detalheDaCobranca('c-1', { acoes: [acao] }),
      'GET /financeiro/cobrancas/c-1/historico/': [],
    })
    abrir('/cobrancas/c-1')
    expect(nomes(await abrirAcao(nome))).toEqual([nome])
  })

  it('a cobrança em validação explica a situação; as outras, não', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/cobrancas/c-1/': detalheDaCobranca('c-1', { situacao: 'EM_VALIDACAO' }),
      'GET /financeiro/cobrancas/c-1/historico/': [],
      'GET /financeiro/cobrancas/c-2/': detalheDaCobranca('c-2'),
      'GET /financeiro/cobrancas/c-2/historico/': [],
    })
    const { unmount } = abrir('/cobrancas/c-1')
    expect(await screen.findByText('Em validação')).toBeInTheDocument()
    expect(nomes()).toEqual(['Em validação'])
    unmount()
    abrir('/cobrancas/c-2')
    expect(await screen.findByText('Aberta')).toBeInTheDocument()
    expect(nomes()).toEqual([])
  })

  it.each([
    ['Prestar contas', 'prestar_contas', ['Prestação de contas', 'Evidência em texto']],
    ['Devolver sobra', 'devolver_sobra', ['Sobra', 'Evidência em texto']],
    ['Pedir complemento', 'pedir_complemento', ['Complemento']],
    ['Liquidar', 'liquidar', ['Liquidar']],
    ['Estornar', 'estornar', ['Estornar gasto']],
  ])('a saída explica %s no formulário', async (nome, acao, esperados) => {
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/saidas/s-1/': detalheDaSaida('s-1', { acoes: [acao] }),
      'GET /financeiro/saidas/s-1/historico/': [],
      'GET /financeiro/gastos/referencias/': REFERENCIAS_DE_GASTOS,
    })
    abrir('/saidas/s-1')
    expect(nomes(await abrirAcao(nome))).toEqual(esperados)
  })

  it('as recorrências explicam o dia, a antecedência e a suspensão', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/recorrencias/': [recorrencia()],
      'GET /financeiro/suspensoes/': [],
    })
    abrir('/recorrencias')
    const suspensoes = await screen.findByRole('region', { name: 'Suspensões' })
    expect(nomes(suspensoes)).toEqual(['Suspensão de cobrança'])
    expect(nomes(await screen.findByRole('form', { name: 'Nova recorrência' }))).toEqual([
      'Dia do vencimento',
      'Antecedência',
    ])
  })

  it('a saída explica os quadros e o valor não reembolsado', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/saidas/s-1/': detalheDaSaida('s-1', {
        devolucoes: [{ id: 'd-1', valor: '10.00', data: '2026-11-20', situacao: 'VALIDADA' }],
        complementos: [{ id: 'k-1', valor: '5.00', situacao: 'APROVADO', solicitacao_id: 'sol-2' }],
      }),
      'GET /financeiro/saidas/s-1/historico/': [],
    })
    abrir('/saidas/s-1')
    await screen.findByRole('region', { name: 'Devoluções vinculadas' })
    expect(nomes()).toEqual(['Valor não reembolsado', 'Prestação de contas', 'Sobra', 'Complemento'])
  })

  it('o caixa das saídas explica só o comprometido', async () => {
    const caixa = {
      total_entradas_validadas: '10.00',
      total_saidas_liquidadas: '5.00',
      total_comprometido: '3.00',
    }
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/caixa/': caixa,
      'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS,
    })
    abrir('/saidas')
    expect(nomes(await screen.findByRole('region', { name: 'Visão do caixa' }))).toEqual(['Comprometido'])
  })

  it('as entradas explicam o total, a origem e a explicação por escrito', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/entradas/resumo/': { quantidade: 2, total: '70.00' },
      'GET /financeiro/entradas/?limite=20': VAZIA,
    })
    abrir('/entradas')
    await screen.findByText('Total validado: R$ 70,00 (2)')
    await screen.findByRole('form', { name: 'Registrar entrada' })
    expect(nomes()).toEqual(['Total validado', 'Origem', 'Evidência em texto'])
  })

  it('a cobrança nova explica o limite, e a chave Pix, a padrão', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/cobrancas/?limite=20': VAZIA,
      'GET /financeiro/categorias/?todas=1': [],
      'GET /financeiro/chaves-pix/?todas=1': [],
    })
    const { unmount } = abrir('/cobrancas')
    await screen.findByLabelText('Limite de inadimplência (dias)')
    expect(nomes()).toEqual(['Limite de inadimplência'])
    unmount()
    abrir('/configuracao/financeiro')
    const chave = await screen.findByRole('form', { name: 'Nova chave Pix' })
    expect(nomes(chave)).toEqual(['Chave padrão'])
    await userEvent.click(icone('Chave padrão'))
    expect(screen.getByLabelText('Definir como chave padrão')).not.toBeChecked()
  })

  it('o gasto novo explica o aprovador quando ele é pedido', async () => {
    const referencias = {
      ...REFERENCIAS_DE_GASTOS,
      precisa_indicar_aprovador: true,
      aprovadores_elegiveis: [BIA],
    }
    simularApi({ ...COMO_ADMIN, 'GET /financeiro/referencias-gastos/': referencias })
    abrir('/gastos/novo')
    await screen.findByLabelText('Aprovador indicado')
    expect(nomes()).toEqual(['Aprovador indicado'])
  })

  it('as permissões explicam a auto-aprovação, e a pessoa, o cargo, o setor e o acesso total', async () => {
    const setor = { id: 's-1', nome: 'Financeiro', ativo: true }
    simularApi({
      ...COMO_ADMIN,
      'GET /permissoes/catalogo/': [
        { codigo: 'convites.gerenciar', nome: 'Gerenciar convites', descricao: 'Convidar.' },
        { codigo: 'solicitacoes.auto_aprovar', nome: 'Auto-aprovar solicitações', descricao: 'Decidir.' },
      ],
      'GET /permissoes/usuarios/u-1/': { cargo: null, setores: [], permissoes: [] },
      'GET /permissoes/cargos/': [],
      'GET /permissoes/setores/': [setor],
      'GET /acesso/usuarios/': [DIRETOR],
      'GET /permissoes/concessoes/': [],
      'GET /acesso/usuarios/u-1/historico/': [],
    })
    const { unmount } = abrir('/admin/permissoes')
    await screen.findByText('Auto-aprovar solicitações', { selector: 'strong' })
    expect(nomes()).toEqual(['Auto-aprovação'])
    unmount()
    abrir('/admin/usuarios/u-1')
    expect(await screen.findByRole('group', { name: 'Setores' })).toBeInTheDocument()
    expect(nomes()).toEqual(['Cargo', 'Setor', 'Acesso total'])
  })

  it('o pedido explica Contestar, e não Recusar', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /aprovacoes/solicitacoes/s-1/': {
        id: 's-1',
        tipo: 'outro.tipo',
        tipo_nome: 'Outro',
        tem_valor: false,
        situacao: 'EM_ANALISE',
        solicitante: BIA,
        aprovador_indicado: null,
        numero_da_versao_atual: 1,
        criada_em: AGORA,
        atualizada_em: AGORA,
        versoes: [],
        acoes: ['contestar', 'recusar'],
      },
      'GET /aprovacoes/solicitacoes/s-1/historico/': [],
    })
    abrir('/solicitacoes/s-1')
    expect(nomes(await abrirAcao('Contestar'))).toEqual(['Contestar'])
    await userEvent.click(screen.getByRole('button', { name: 'Fechar' }))
    expect(nomes(await abrirAcao('Recusar'))).toEqual([])
  })

  it('cada relatório diz o que traz, e a explicação troca com a escolha', async () => {
    const tipo = (codigo: string, nome: string) => ({ codigo, nome, formatos: ['PDF'], parametros: 'NENHUM' })
    simularApi({
      ...COMO_ADMIN,
      'GET /relatorios/tipos/': [
        tipo('INADIMPLENCIA', 'Inadimplência'),
        tipo('MEUS_DADOS', 'Meus dados'),
        tipo('NOVO', 'Novo'),
      ],
      'GET /relatorios/pedidos/': VAZIA,
    })
    abrir('/relatorios')
    await screen.findByRole('option', { name: 'Meus dados' })
    expect(icone('Inadimplência')).toHaveAccessibleDescription(EXPLICACOES.relatorioDeInadimplencia.texto)
    await userEvent.selectOptions(screen.getByLabelText('Relatório'), 'MEUS_DADOS')
    expect(nomes()).toEqual(['Meus dados'])
    await userEvent.selectOptions(screen.getByLabelText('Relatório'), 'NOVO')
    expect(nomes()).toEqual([])
  })
})
