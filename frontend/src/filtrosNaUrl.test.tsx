import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DIRETOR, erro, simularApi, type Chamada } from './test/api'
import {
  BIA,
  COMO_ADMIN,
  REFERENCIAS_DE_GASTOS,
  VAZIA,
  cobranca,
  detalheDaCobranca,
  recorrencia,
} from './test/dados'
import { abrirComEndereco } from './test/navegar'
import { segurar } from './test/segurar'

const ID = '0c1f2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b'
const PERIODO = 'de=2026-11-01&ate=2026-11-30'

const ROTAS = {
  ...COMO_ADMIN,
  'GET /aprovacoes/tipos/': [{ codigo: 'financeiro.gasto', nome: 'Gasto', tem_valor: true }],
  'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS,
  'GET /financeiro/recorrencias/': [recorrencia()],
  'GET /financeiro/suspensoes/': [],
}

const pediu = (chamadas: Chamada[], ...partes: string[]) =>
  chamadas.some((c) => c.metodo === 'GET' && partes.every((parte) => c.caminho.includes(parte)))

afterEach(() => vi.unstubAllGlobals())

const escolher = (rotulo: string, valor: string) => async (user: UserEvent) =>
  user.selectOptions(await screen.findByLabelText(rotulo), valor)
const clicar = (papel: string, name: string) => async (user: UserEvent) =>
  user.click(await screen.findByRole(papel, { name }))

describe('o filtro escolhido vai para o endereço', () => {
  it.each([
    ['/solicitacoes', 'situacao=APROVADA', escolher('Situação', 'APROVADA')],
    ['/minhas-cobrancas', 'situacao=PAGA', escolher('Situação', 'PAGA')],
    ['/cobrancas', 'situacao=PAGA', escolher('Situação', 'PAGA')],
    ['/entradas', 'situacao=VALIDADA', escolher('Situação', 'VALIDADA')],
    ['/saidas', 'fila=atrasadas', clicar('button', 'Em atraso')],
    ['/saidas', 'alvo_tipo=ENTRADA', escolher('Alvo do estorno', 'ENTRADA')],
    ['/lancamentos', 'tipo=COBRANCA', clicar('button', 'Cobranças')],
    ['/eventos/historico', 'situacao=CANCELADO', escolher('Situação', 'CANCELADO')],
    ['/documentos', 'tipo=ATA', escolher('Tipo', 'ATA')],
    ['/recorrencias', 'inativas=1', clicar('checkbox', 'Incluir inativas')],
    ['/recorrencias', 'encerradas=1', clicar('checkbox', 'Incluir encerradas')],
  ])('%s: %s', async (caminho, filtro, filtrar) => {
    simularApi(ROTAS)
    const endereco = abrirComEndereco(caminho)
    await filtrar(userEvent.setup())
    await waitFor(() => expect(endereco()).toBe(`${caminho}?${filtro}`))
  })

  it('o mês do calendário também', async () => {
    const chamadas = simularApi(ROTAS)
    const endereco = abrirComEndereco('/eventos?mes=2026-11')
    await userEvent.click(await screen.findByRole('button', { name: /próximo mês/i }))
    expect(screen.getByRole('heading', { name: 'dezembro de 2026' })).toBeInTheDocument()
    await waitFor(() => expect(endereco()).toBe('/eventos?mes=2026-12'))
    expect(pediu(chamadas, '/eventos/calendario/?mes=2026-11')).toBe(true)
    expect(pediu(chamadas, '/eventos/calendario/?mes=2026-12')).toBe(true)
  })
})

describe('o endereço com filtro abre a lista filtrada', () => {
  it.each([
    ['/solicitacoes', 'tipo=financeiro.gasto&situacao=APROVADA&minhas=1', '/aprovacoes/solicitacoes/'],
    ['/minhas-cobrancas', 'situacao=PAGA', '/financeiro/minhas-cobrancas/'],
    [
      '/cobrancas',
      `situacao=PAGA&categoria_id=${ID}&devedor_id=${ID}&${PERIODO}&inadimplentes=1`,
      '/financeiro/cobrancas/',
    ],
    ['/entradas', `situacao=VALIDADA&categoria_id=${ID}&${PERIODO}`, '/financeiro/entradas/?'],
    [
      '/saidas',
      `situacao=LIQUIDADA&categoria_id=${ID}&setor_id=${ID}&solicitante_id=${ID}&${PERIODO}`,
      '/financeiro/saidas/',
    ],
    ['/lancamentos', `${PERIODO}&tipo=SAIDA&estado=REALIZADO&categoria_id=${ID}`, '/financeiro/lancamentos/'],
    ['/eventos/historico', `situacao=CANCELADO&categoria_id=${ID}&${PERIODO}`, '/eventos/?'],
    ['/documentos', `categoria_id=${ID}&tipo=ATA&titulo=estatuto&arquivados=1`, '/comunicacao/documentos/'],
  ])('%s?%s', async (caminho, filtro, rota) => {
    const chamadas = simularApi(ROTAS)
    abrirComEndereco(`${caminho}?${filtro}`)
    await waitFor(() => expect(pediu(chamadas, rota, ...filtro.split('&'))).toBe(true))
  })

  it('/recorrencias, cada parte com o seu filtro', async () => {
    const chamadas = simularApi(ROTAS)
    abrirComEndereco(`/recorrencias?devedor_id=${ID}&inativas=1&diretor_id=${ID}&encerradas=1`)
    await waitFor(() => {
      expect(pediu(chamadas, '/financeiro/recorrencias/?', `devedor_id=${ID}`, 'todas=1')).toBe(true)
      expect(pediu(chamadas, '/financeiro/suspensoes/?', `diretor_id=${ID}`, 'todas=1')).toBe(true)
    })
  })
})

describe('filtro inválido no endereço é ignorado', () => {
  const RUIM = [
    'situacao=constructor&tipo=NADA&estado=NADA&categoria_id=1&devedor_id=x&setor_id=x&solicitante_id=x',
    'de=2026-02-31&ate=ontem&fila=x&alvo_tipo=x&minhas=x&inadimplentes=x&arquivados=x&entrada=x',
    `titulo=${'a'.repeat(121)}`,
  ].join('&')

  it.each([
    ['/solicitacoes', '/aprovacoes/solicitacoes/?limite=20'],
    ['/minhas-cobrancas', '/financeiro/minhas-cobrancas/?limite=20'],
    ['/cobrancas', '/financeiro/cobrancas/?limite=20'],
    ['/entradas', '/financeiro/entradas/?limite=20'],
    ['/saidas', '/financeiro/saidas/?limite=20'],
    ['/lancamentos', '/financeiro/lancamentos/'],
    ['/eventos/historico', '/eventos/?limite=20'],
    ['/documentos', '/comunicacao/documentos/'],
  ])('%s', async (caminho, semFiltro) => {
    const chamadas = simularApi({ ...ROTAS, [`GET ${semFiltro}`]: VAZIA })
    abrirComEndereco(`${caminho}?${RUIM}`)
    const rota = semFiltro.split('?')[0]
    await waitFor(() =>
      expect(chamadas.filter((c) => c.caminho.split('?')[0] === rota).at(-1)?.caminho).toBe(semFiltro),
    )
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument()
  })

  it('/eventos cai no mês corrente', async () => {
    const chamadas = simularApi(ROTAS)
    abrirComEndereco('/eventos?mes=2026-13')
    expect(await screen.findByRole('grid')).toBeInTheDocument()
    expect(pediu(chamadas, 'mes=2026-13')).toBe(false)
  })
})

describe('abrir um item e voltar', () => {
  it('traz o filtro, as páginas carregadas e a posição', async () => {
    const lista = 'GET /financeiro/cobrancas/?situacao=PAGA'
    const chamadas = simularApi({
      ...ROTAS,
      [`${lista}&limite=20`]: { itens: [cobranca('x1')], tem_mais: true },
      [`${lista}&antes=x1&limite=20`]: { itens: [cobranca('x2')], tem_mais: true },
      [`${lista}&antes=x2&limite=20`]: { itens: [cobranca('x3')], tem_mais: false },
      'GET /financeiro/cobrancas/x2/': detalheDaCobranca('x2'),
      'GET /financeiro/cobrancas/x2/historico/': [],
    })
    const rolar = vi.fn()
    vi.stubGlobal('scrollTo', rolar)
    const user = userEvent.setup()
    const endereco = abrirComEndereco('/cobrancas?situacao=PAGA')
    await user.click(await screen.findByRole('button', { name: 'Carregar mais' }))
    const item = await screen.findByRole('link', { name: 'Mensalidade x2' })
    vi.stubGlobal('scrollY', 640)
    fireEvent.scroll(window)
    await user.click(item)
    await screen.findByRole('heading', { level: 1, name: 'Mensalidade x2' })
    vi.stubGlobal('scrollY', 0)
    const antes = chamadas.length

    await user.click(screen.getByRole('link', { name: 'Voltar' }))

    expect(await screen.findByRole('link', { name: 'Mensalidade x2' })).toBeInTheDocument()
    expect(endereco()).toBe('/cobrancas?situacao=PAGA')
    expect(screen.getByLabelText('Situação')).toHaveValue('PAGA')
    await waitFor(() => expect(rolar).toHaveBeenCalledWith(0, 640))
    // Só as páginas que estavam na tela.
    expect(chamadas.slice(antes).some((c) => c.caminho.includes('antes=x2'))).toBe(false)
  })

  it('se a página seguinte falha na volta, não fica tentando', async () => {
    let falhar = false
    const segunda = 'GET /financeiro/cobrancas/?antes=x1&limite=20'
    const chamadas = simularApi({
      ...ROTAS,
      'GET /financeiro/cobrancas/?limite=20': { itens: [cobranca('x1')], tem_mais: true },
      [segunda]: () =>
        falhar ? erro(500, 'INTERNAL_ERROR', 'falhou') : { itens: [cobranca('x2')], tem_mais: false },
      'GET /financeiro/cobrancas/x1/': detalheDaCobranca('x1'),
      'GET /financeiro/cobrancas/x1/historico/': [],
    })
    const user = userEvent.setup()
    abrirComEndereco('/cobrancas')
    await user.click(await screen.findByRole('button', { name: 'Carregar mais' }))
    await screen.findByRole('link', { name: 'Mensalidade x2' })
    await user.click(screen.getByRole('link', { name: 'Mensalidade x1' }))
    falhar = true
    await user.click(await screen.findByRole('link', { name: 'Voltar' }))
    await waitFor(() => expect(chamadas.filter((c) => `GET ${c.caminho}` === segunda)).toHaveLength(2))
    expect(await screen.findByText('falhou')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Carregar mais' })).toBeEnabled()
    expect(chamadas.filter((c) => `GET ${c.caminho}` === segunda)).toHaveLength(2)
  })

  it('quem rola durante a retomada fica onde está', async () => {
    const chamadas = simularApi({
      ...ROTAS,
      'GET /financeiro/cobrancas/?limite=20': { itens: [cobranca('x1')], tem_mais: true },
      'GET /financeiro/cobrancas/?antes=x1&limite=20': { itens: [cobranca('x2')], tem_mais: false },
      'GET /financeiro/cobrancas/x1/': detalheDaCobranca('x1'),
      'GET /financeiro/cobrancas/x1/historico/': [],
    })
    const rolar = vi.fn()
    vi.stubGlobal('scrollTo', rolar)
    const user = userEvent.setup()
    abrirComEndereco('/cobrancas')
    await user.click(await screen.findByRole('button', { name: 'Carregar mais' }))
    await screen.findByRole('link', { name: 'Mensalidade x2' })
    vi.stubGlobal('scrollY', 640)
    fireEvent.scroll(window)
    await user.click(screen.getByRole('link', { name: 'Mensalidade x1' }))
    const pagina = segurar('GET /financeiro/cobrancas/?antes=x1&limite=20')
    await user.click(await screen.findByRole('link', { name: 'Voltar' }))
    await screen.findByRole('link', { name: 'Mensalidade x1' })
    // A lista aparece antes de o site pedir a página seguinte, e um gesto nesse intervalo cancela o pedido.
    await waitFor(() => expect(chamadas.filter((c) => c.caminho.includes('antes=x1'))).toHaveLength(2))
    fireEvent.wheel(window)
    pagina.soltar()
    expect(await screen.findByRole('link', { name: 'Mensalidade x2' })).toBeInTheDocument()
    expect(rolar).not.toHaveBeenCalled()
  })

  it('só na lista a rolagem ao voltar deixa de ser do navegador', async () => {
    simularApi({
      ...ROTAS,
      'GET /financeiro/cobrancas/?limite=20': { itens: [cobranca('x1')], tem_mais: true },
      'GET /financeiro/cobrancas/?antes=x1&limite=20': { itens: [cobranca('x2')], tem_mais: false },
      'GET /financeiro/cobrancas/x1/': detalheDaCobranca('x1'),
      'GET /financeiro/cobrancas/x1/historico/': [],
    })
    abrirComEndereco('/cobrancas')
    const item = await screen.findByRole('link', { name: 'Mensalidade x1' })
    fireEvent.scroll(window)
    expect(window.history.scrollRestoration).toBe('manual')
    await userEvent.click(screen.getByRole('button', { name: 'Carregar mais' }))
    await screen.findByRole('link', { name: 'Mensalidade x2' })
    expect(window.history.scrollRestoration).toBe('manual')
    await userEvent.click(item)
    await screen.findByRole('heading', { level: 1, name: 'Mensalidade x1' })
    expect(window.history.scrollRestoration).toBe('auto')
  })

  it('pelo menu, a lista abre sem filtro', async () => {
    simularApi({ ...ROTAS, 'GET /financeiro/cobrancas/?limite=20': VAZIA })
    const user = userEvent.setup()
    const endereco = abrirComEndereco('/cobrancas')
    await user.selectOptions(await screen.findByLabelText('Situação'), 'PAGA')
    await waitFor(() => expect(endereco()).toBe('/cobrancas?situacao=PAGA'))
    await user.click(screen.getByRole('link', { name: 'Cobranças' }))
    expect(endereco()).toBe('/cobrancas')
    expect(screen.getByLabelText('Situação')).toHaveValue('')
  })
})

describe('valor do endereço que não está nas opções', () => {
  it.each([
    ['/cobrancas', 'Filtrar por pessoa', 'devedor_id'],
    ['/cobrancas', 'Categoria', 'categoria_id'],
    ['/recorrencias', 'Filtrar por pessoa', 'devedor_id'],
    ['/entradas', 'Categoria', 'categoria_id'],
    ['/saidas', 'Categoria', 'categoria_id'],
    ['/saidas', 'Setor', 'setor_id'],
    ['/saidas', 'Solicitante', 'solicitante_id'],
    ['/lancamentos', 'Categoria', 'categoria_id'],
    ['/eventos/historico', 'Categoria', 'categoria_id'],
    ['/documentos', 'Categoria', 'categoria_id'],
  ])('%s, %s: aparece e pode ser tirado', async (caminho, rotulo, parametro) => {
    simularApi(ROTAS)
    const endereco = abrirComEndereco(`${caminho}?${parametro}=${ID}`)
    // O mesmo rótulo existe nos formulários da página; o filtro vem primeiro.
    const campo = (await screen.findAllByLabelText(rotulo))[0]
    expect(campo).toHaveDisplayValue('Fora da lista')
    await userEvent.selectOptions(campo, '')
    if (caminho === '/lancamentos') await clicar('button', 'Filtrar')(userEvent.setup())
    await waitFor(() => expect(endereco()).toBe(caminho))
    expect(within(campo).queryByRole('option', { name: 'Fora da lista' })).not.toBeInTheDocument()
  })
})

describe('filtros que a API já aceitava', () => {
  const SEM_CRIAR = {
    ...ROTAS,
    'GET /acesso/sessao/': { usuario: { ...DIRETOR, tem_cargo: true } },
    'GET /permissoes/minhas/': {
      cargo: { id: 'ca-1', nome: 'Diretor', ativo: true },
      setores: [],
      permissoes: [],
    },
  }
  it.each([
    ['quem cria cobranças', { ...ROTAS, 'GET /financeiro/pessoas/?finalidade=devedor': [BIA] }],
    ['quem só consulta', SEM_CRIAR],
  ])('Cobranças filtra por pessoa: %s', async (_quem, rotas) => {
    const chamadas = simularApi(rotas)
    abrirComEndereco('/cobrancas')
    const pessoa = await screen.findByLabelText('Filtrar por pessoa')
    await within(pessoa).findByRole('option', { name: BIA.nome })
    await userEvent.selectOptions(pessoa, BIA.id)
    await waitFor(() => expect(pediu(chamadas, '/financeiro/cobrancas/?', 'devedor_id=u-1')).toBe(true))
  })

  it('Recorrências e suspensões filtram por pessoa, sem encolher a escolha da nova suspensão', async () => {
    const chamadas = simularApi({
      ...ROTAS,
      'GET /financeiro/categorias/?natureza=ENTRADA': [],
      'GET /financeiro/pessoas/?finalidade=devedor': [BIA],
      'GET /financeiro/pessoas/?finalidade=suspensao': [BIA],
      'GET /financeiro/recorrencias/?devedor_id=u-1': [],
      'GET /financeiro/suspensoes/?diretor_id=u-1': [],
    })
    const user = userEvent.setup()
    abrirComEndereco('/recorrencias')
    const parte = (name: string) => within(screen.getByRole('region', { name }))
    expect(await screen.findByText(/^Mensalidade padrão — /)).toBeInTheDocument()
    await user.selectOptions(parte('Recorrências').getByLabelText('Filtrar por pessoa'), BIA.id)
    await waitFor(() => expect(screen.queryByText(/^Mensalidade padrão — /)).not.toBeInTheDocument())
    expect(parte('Suspensões').getByRole('option', { name: /^Mensalidade padrão/ })).toBeInTheDocument()
    await user.selectOptions(parte('Suspensões').getByLabelText('Filtrar por pessoa'), BIA.id)
    await waitFor(() => expect(pediu(chamadas, '/financeiro/suspensoes/?diretor_id=u-1')).toBe(true))
  })

  it('Entradas filtra por período, na lista e no total', async () => {
    const chamadas = simularApi(ROTAS)
    abrirComEndereco('/entradas')
    fireEvent.change(await screen.findByLabelText('De'), { target: { value: '2026-11-01' } })
    fireEvent.change(screen.getByLabelText('Até'), { target: { value: '2026-11-30' } })
    await waitFor(() => {
      expect(pediu(chamadas, '/financeiro/entradas/?', PERIODO)).toBe(true)
      expect(pediu(chamadas, '/financeiro/entradas/resumo/', PERIODO)).toBe(true)
    })
  })

  it('o comunicado acha o documento pelo título e guarda o que já foi escolhido', async () => {
    const doc = (id: string, titulo: string) => ({ id, titulo, tipo: 'DOCUMENTO', situacao: 'VIGENTE' })
    const chamadas = simularApi({
      ...ROTAS,
      'GET /comunicacao/documentos/': { itens: [doc('d-1', 'Estatuto')], tem_mais: true },
      'GET /comunicacao/documentos/?titulo=ata': { itens: [doc('d-2', 'Ata de maio')], tem_mais: true },
      'GET /comunicacao/documentos/?titulo=ata&antes=d-2': {
        itens: [doc('d-3', 'Ata de abril')],
        tem_mais: false,
      },
    })
    const user = userEvent.setup()
    abrirComEndereco('/feed/novo')
    await user.click(await screen.findByRole('checkbox', { name: 'Estatuto' }))
    await user.type(screen.getByLabelText('Buscar documento pelo título'), 'ata{Enter}')
    await user.click(await screen.findByRole('checkbox', { name: 'Ata de maio' }))
    expect(screen.getByRole('checkbox', { name: 'Estatuto' })).toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Mais documentos' }))
    expect(await screen.findByRole('checkbox', { name: 'Ata de abril' })).not.toBeChecked()
    // Enter na busca não publica o comunicado.
    expect(chamadas.some((c) => c.metodo === 'POST')).toBe(false)
  })
})
