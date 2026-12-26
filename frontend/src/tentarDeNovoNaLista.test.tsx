import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DIRETOR, erro, simularApi } from './test/api'
import { AGORA, COMO_ADMIN, MENSALIDADE, REFERENCIAS_DE_GASTOS, VAZIA, cobranca } from './test/dados'
import { abrirComEndereco } from './test/navegar'

// A lista que falha com a página aberta tem o próprio "Tentar de novo", que pede só ela outra vez.

const FALHA = 'A lista falhou.'
const falhar = () => erro(500, 'FALHA_DE_TESTE', FALHA)
const CATEGORIA = { id: 'cat-9', nome: 'Diversos', ativa: true, criada_em: AGORA }
const CARGO = { id: 'ca-1', nome: 'Tesoureiro', ativo: true }
const TOTAL = { quantidade: 1, total: '10.00' }
const CAIXA = {
  total_entradas_validadas: '0.00',
  total_saidas_liquidadas: '0.00',
  total_comprometido: '0.00',
}

const LANCAMENTOS = 'GET /financeiro/lancamentos/'
const COBRANCAS = 'GET /financeiro/cobrancas/?limite=20'
const ENTRADAS = 'GET /financeiro/entradas/?limite=20'
const RESUMO = 'GET /financeiro/entradas/resumo/'
const SAIDAS = 'GET /financeiro/saidas/?limite=20'
const ESTORNOS = 'GET /financeiro/estornos/?limite=20'
const DO_CAIXA = 'GET /financeiro/caixa/'

const ROTAS = {
  ...COMO_ADMIN,
  'GET /financeiro/categorias/?natureza=ENTRADA': [MENSALIDADE],
  'GET /financeiro/categorias/?todas=1': [MENSALIDADE],
  'GET /financeiro/chaves-pix/': [],
  'GET /financeiro/chaves-pix/?todas=1': [],
  'GET /financeiro/pessoas/?finalidade=devedor': [],
  'GET /financeiro/pessoas/?finalidade=suspensao': [],
  'GET /financeiro/recorrencias/': [],
  'GET /financeiro/suspensoes/': [],
  'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS,
  [DO_CAIXA]: CAIXA,
  [LANCAMENTOS]: VAZIA,
  [COBRANCAS]: VAZIA,
  [ENTRADAS]: VAZIA,
  [RESUMO]: TOTAL,
  [SAIDAS]: VAZIA,
  [ESTORNOS]: VAZIA,
  'GET /aprovacoes/tipos/': [],
  'GET /aprovacoes/motivos/?todos=1': [],
  'GET /aprovacoes/tipos-de-decisao/': [{ codigo: 'tipo.teste', nome: 'Tipo de teste' }],
  'GET /comunicacao/categorias/': [],
  'GET /eventos/categorias/': [],
  'GET /relatorios/tipos/': [],
  'GET /permissoes/catalogo/': [],
  'GET /permissoes/concessoes/': [],
  'GET /permissoes/cargos/': [],
  'GET /permissoes/setores/': [],
  'GET /acesso/usuarios/': [],
}

const RECORRENCIA = {
  id: 'rec-1',
  devedor: { id: DIRETOR.id, nome: DIRETOR.nome },
  categoria_id: 'cat-1',
  categoria_nome: 'Mensalidade',
  descricao: 'Plano do clube',
  valor: '100.00',
  periodicidade: 'MENSAL',
  dia_vencimento: 10,
  mes_vencimento: null,
  antecedencia_dias: 5,
  limite_de_inadimplencia: 30,
  ativa: true,
}

afterEach(() => vi.unstubAllGlobals())

/** O botão que está junto da mensagem, e não o de outra falha da mesma tela. */
async function botaoDe(mensagem: string) {
  const grupo = (await screen.findByText(mensagem)).closest<HTMLElement>('.grupo-opcoes')
  if (!grupo) throw new Error(`"${mensagem}" está sem "Tentar de novo".`)
  return within(grupo).getByRole('button', { name: 'Tentar de novo' })
}

describe('a lista que falhou oferece tentar de novo', () => {
  it.each<[string, string, unknown, RegExp]>([
    ['/lancamentos', LANCAMENTOS, VAZIA, /^Nenhum lançamento encontrado/],
    ['/cobrancas', COBRANCAS, VAZIA, /^Nenhuma cobrança encontrada/],
    ['/entradas', ENTRADAS, VAZIA, /^Nenhuma entrada encontrada/],
    ['/entradas', RESUMO, TOTAL, /^Total validado/],
    ['/saidas', SAIDAS, VAZIA, /^Nenhuma saída encontrada/],
    ['/saidas', ESTORNOS, VAZIA, /^Nenhum estorno registrado/],
    ['/saidas', DO_CAIXA, CAIXA, /^Comprometido/],
    ['/minhas-cobrancas', 'GET /financeiro/minhas-cobrancas/?limite=20', VAZIA, /^Nenhuma cobrança enc/],
    ['/solicitacoes', 'GET /aprovacoes/solicitacoes/?limite=20', VAZIA, /^Nenhuma solicitação encontrada/],
    ['/fila', 'GET /aprovacoes/fila/', [], /^Nada para decidir agora/],
    ['/eventos?mes=2026-11', 'GET /eventos/calendario/?mes=2026-11', [], /^Nenhum evento neste mês/],
    ['/eventos/historico', 'GET /eventos/?limite=20', VAZIA, /^Nenhum evento encontrado/],
    ['/documentos', 'GET /comunicacao/documentos/', VAZIA, /^Nenhum documento encontrado/],
    ['/feed', 'GET /comunicacao/comunicados/', { ...VAZIA, fixados: [] }, /^Nenhum comunicado publicado/],
    ['/feed/despublicados', 'GET /comunicacao/comunicados/despublicados/', VAZIA, /^Nenhum comunicado desp/],
    ['/relatorios', 'GET /relatorios/pedidos/', VAZIA, /^Você ainda não pediu nenhum relatório/],
    ['/admin/usuarios', 'GET /acesso/usuarios/', [], /^Nenhum usuário encontrado/],
    ['/admin/motivos', 'GET /aprovacoes/motivos/?todos=1', [], /^Nenhum motivo cadastrado/],
    ['/admin/motivos', 'GET /aprovacoes/tipos-de-decisao/', [{ codigo: 't', nome: 'Um tipo' }], /^Um t/],
    ['/admin/cargos', 'GET /permissoes/cargos/', [CARGO], /^Tesoureiro/],
    ['/admin/categorias-de-documento', 'GET /comunicacao/categorias/?todas=1', [CATEGORIA], /^Desativar/],
    ['/admin/categorias-de-evento', 'GET /eventos/categorias/?todas=1', [CATEGORIA], /^Desativar/],
    ['/admin/permissoes', 'GET /permissoes/concessoes/', [], /^Conceder/],
    ['/recorrencias', 'GET /financeiro/recorrencias/', [RECORRENCIA], /Plano do clube/],
    ['/configuracao/financeiro', 'GET /financeiro/categorias/?todas=1', [MENSALIDADE], /^Mensalidade/],
  ])('%s, com %s', async (caminho, rota, resposta, aparece) => {
    let falha = true
    const chamadas = simularApi({ ...ROTAS, [rota]: () => (falha ? falhar() : resposta) })
    const pedidos = () => chamadas.filter((c) => `${c.metodo} ${c.caminho}` === rota).length
    abrirComEndereco(caminho)
    const tentar = await botaoDe(FALHA)
    const antes = pedidos()

    // A que falha de novo volta a avisar.
    await userEvent.click(tentar)
    await waitFor(() => expect(pedidos()).toBe(antes + 1))
    const outraVez = await botaoDe(FALHA)

    falha = false
    await userEvent.click(outraVez)
    expect((await screen.findAllByText(aparece)).length).toBeGreaterThan(0)
    expect(screen.queryByText(FALHA)).not.toBeInTheDocument()
    expect(pedidos()).toBe(antes + 2)
  })
})

describe('o botão da lista não é o das opções do filtro', () => {
  it.each([
    [
      '/lancamentos',
      LANCAMENTOS,
      'GET /financeiro/categorias/?todas=1',
      'Não foi possível carregar as categorias.',
    ],
    [
      '/cobrancas',
      COBRANCAS,
      'GET /financeiro/categorias/?natureza=ENTRADA',
      'Não foi possível carregar: categorias.',
    ],
  ])('%s', async (caminho, lista, opcoes, frase) => {
    const chamadas = simularApi({ ...ROTAS, [lista]: falhar, [opcoes]: falhar })
    const pedidos = (rota: string) => chamadas.filter((c) => `${c.metodo} ${c.caminho}` === rota).length
    abrirComEndereco(caminho)
    await botaoDe(frase)

    await userEvent.click(await botaoDe(FALHA))
    await waitFor(() => expect(pedidos(lista)).toBe(2))
    await botaoDe(FALHA)
    expect(pedidos(opcoes)).toBe(1)

    await userEvent.click(await botaoDe(frase))
    await waitFor(() => expect(pedidos(opcoes)).toBe(2))
    expect(pedidos(lista)).toBe(2)
  })
})

describe('com a página já aberta', () => {
  it('repete a consulta do filtro escolhido, no mesmo endereço', async () => {
    const PAGAS = 'GET /financeiro/cobrancas/?situacao=PAGA&limite=20'
    let falha = true
    simularApi({
      ...ROTAS,
      [COBRANCAS]: { itens: [cobranca('aberta')], tem_mais: true },
      [PAGAS]: () => (falha ? falhar() : { itens: [cobranca('paga')], tem_mais: false }),
    })
    const endereco = abrirComEndereco('/cobrancas')
    await screen.findByText('Mensalidade aberta')
    await userEvent.selectOptions(screen.getByLabelText('Situação'), 'PAGA')
    const tentar = await botaoDe(FALHA)
    falha = false
    await userEvent.click(tentar)
    expect(await screen.findByText('Mensalidade paga')).toBeInTheDocument()
    expect(screen.queryByText('Mensalidade aberta')).not.toBeInTheDocument()
    expect(endereco()).toBe('/cobrancas?situacao=PAGA')
  })

  it('em Saídas, um aviso só repete tudo o que falhou', async () => {
    let falha = true
    simularApi({
      ...ROTAS,
      [DO_CAIXA]: () => (falha ? falhar() : CAIXA),
      [SAIDAS]: () => (falha ? falhar() : VAZIA),
      [ESTORNOS]: () => (falha ? falhar() : VAZIA),
    })
    abrirComEndereco('/saidas')
    const tentar = await botaoDe(FALHA)
    falha = false
    await userEvent.click(tentar)
    expect(await screen.findByText(/^Nenhuma saída encontrada/)).toBeInTheDocument()
    expect(await screen.findByText(/^Nenhum estorno registrado/)).toBeInTheDocument()
    expect(await screen.findByText(/^Comprometido/)).toBeInTheDocument()
    expect(screen.queryByText(FALHA)).not.toBeInTheDocument()
  })

  it('a recusa de uma ação não ganha o botão, que só recarregaria a lista', async () => {
    simularApi({
      ...ROTAS,
      'GET /acesso/convites/': [],
      'POST /acesso/convites/': erro(409, 'FALHA_DE_TESTE', 'Convite recusado.'),
    })
    abrirComEndereco('/admin/convites')
    await userEvent.click(await screen.findByRole('button', { name: 'Gerar convite' }))
    expect(await screen.findByText('Convite recusado.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).not.toBeInTheDocument()
  })
})
