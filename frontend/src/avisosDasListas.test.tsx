import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DIRETOR, erro, simularApi } from './test/api'
import { AGORA, BIA, COMO_ADMIN, REFERENCIAS_DE_GASTOS, VAZIA } from './test/dados'
import { abrirComEndereco } from './test/navegar'
import { segurar } from './test/segurar'

const ID = '0c1f2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b'
const FALHA = 'A lista falhou.'
const falhar = erro(500, 'FALHA_DE_TESTE', FALHA)
const RESUMO = '/financeiro/entradas/resumo/'
const LISTA = '/financeiro/entradas/'
const total = (valor: string) => ({ quantidade: 1, total: valor })
const reais = (valor: string) => new RegExp(`^Total validado: R\\$\\s${valor}`)

const ROTAS = {
  ...COMO_ADMIN,
  'GET /financeiro/categorias/?natureza=ENTRADA': [],
  'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS,
  'GET /financeiro/caixa/': {
    total_entradas_validadas: '0.00',
    total_saidas_liquidadas: '0.00',
    total_comprometido: '0.00',
  },
  'GET /comunicacao/categorias/': [],
  'GET /eventos/categorias/': [],
}

const ENTRADA = {
  id: 'e-1',
  tipo: 'OUTRA',
  categoria_id: 'cat-1',
  categoria_nome: 'Diversos',
  saida_id: null,
  valor: '40.00',
  data: '2026-11-05',
  origem: 'Sobra do frete',
  evidencia_texto: '',
  comprovante_disponivel: false,
  comprovante_nome: '',
  registrada_por: BIA,
  situacao: 'EM_VALIDACAO',
  decidido_por: null,
  motivo_texto: '',
  decisao_texto: '',
  registrada_em: AGORA,
  decidido_em: null,
  estorno: null,
  acoes: ['validar'],
}

afterEach(() => vi.unstubAllGlobals())

describe('o total de Entradas é o do pedido mais novo', () => {
  const DE = '?de=2026-11-01'
  const PERIODO = '?de=2026-11-01&ate=2026-11-30'
  const rotas = {
    ...ROTAS,
    [`GET ${LISTA}?limite=20`]: VAZIA,
    [`GET ${LISTA}${DE}&limite=20`]: VAZIA,
    [`GET ${LISTA}${PERIODO}&limite=20`]: VAZIA,
    [`GET ${RESUMO}`]: total('5.00'),
    [`GET ${RESUMO}${DE}`]: total('10.00'),
    [`GET ${RESUMO}${PERIODO}`]: total('20.00'),
  }

  /** Abre a tela e preenche "De" e "Até" em seguida: saem dois pedidos de total. */
  async function preencherPeriodo() {
    const endereco = abrirComEndereco('/entradas')
    await screen.findByText(reais('5,00'))
    fireEvent.change(screen.getByLabelText('De'), { target: { value: '2026-11-01' } })
    await waitFor(() => expect(endereco()).toBe(`/entradas${DE}`))
    fireEvent.change(screen.getByLabelText('Até'), { target: { value: '2026-11-30' } })
    await waitFor(() => expect(endereco()).toBe(`/entradas${PERIODO}`))
  }
  /** Dá tempo de a resposta solta chegar à tela. */
  const respirar = () => waitFor(() => new Promise((ok) => setTimeout(ok, 50)))

  it('a resposta antiga chega por último', async () => {
    simularApi(rotas)
    const antiga = segurar(`GET ${RESUMO}${DE}`)
    await preencherPeriodo()
    await screen.findByText(reais('20,00'))
    antiga.soltar()
    await respirar()
    expect(screen.getByText(reais('20,00'))).toBeInTheDocument()
  })

  it('a resposta antiga chega antes da nova', async () => {
    simularApi(rotas)
    const antiga = segurar(`GET ${RESUMO}${DE}`)
    const nova = segurar(`GET ${RESUMO}${PERIODO}`)
    await preencherPeriodo()
    antiga.soltar()
    await respirar()
    expect(screen.queryByText(reais('10,00'))).not.toBeInTheDocument()
    nova.soltar()
    expect(await screen.findByText(reais('20,00'))).toBeInTheDocument()
  })

  it('se o mais novo falha, o total antigo sai da tela', async () => {
    simularApi({ ...rotas, [`GET ${RESUMO}${PERIODO}`]: falhar })
    await preencherPeriodo()
    expect(await screen.findByText(FALHA)).toBeInTheDocument()
    expect(screen.queryByText(/^Total validado/)).not.toBeInTheDocument()
  })

  it('a decisão sem resposta refaz o total do filtro atual, e não o de quando foi enviada', async () => {
    const chamadas = simularApi({
      ...rotas,
      [`GET ${LISTA}?limite=20`]: { itens: [ENTRADA], tem_mais: false },
      [`GET ${LISTA}e-1/`]: ENTRADA,
      'GET /aprovacoes/motivos/?tipo_de_decisao=financeiro.entrada_validar': [],
      [`POST ${LISTA}e-1/validar/`]: () => {
        throw new TypeError('Failed to fetch')
      },
    })
    const detalhe = segurar(`GET ${LISTA}e-1/`)
    const endereco = abrirComEndereco('/entradas')
    await userEvent.click(await screen.findByRole('button', { name: 'Validar' }))
    fireEvent.submit(await screen.findByRole('form', { name: 'Validar entrada' }))
    await waitFor(() => expect(chamadas.some((c) => c.caminho === `${LISTA}e-1/`)).toBe(true))
    fireEvent.change(screen.getByLabelText('De'), { target: { value: '2026-11-01' } })
    await waitFor(() => expect(endereco()).toBe(`/entradas${DE}`))
    await screen.findByText(reais('10,00'))
    const totais = () => chamadas.filter((c) => c.caminho.startsWith(RESUMO))
    const antes = totais().length
    detalhe.soltar()
    await waitFor(() => expect(totais()).toHaveLength(antes + 1))
    expect(totais().at(-1)?.caminho).toBe(`${RESUMO}${DE}`)
  })
})

describe('o erro da lista sai quando ela carrega', () => {
  it.each([
    ['/entradas', 'Buscar por origem', LISTA, 'busca', VAZIA],
    ['/saidas', 'Buscar por descrição', '/financeiro/saidas/', 'busca', VAZIA],
    ['/eventos/historico', 'Buscar por título ou local', '/eventos/', 'busca', VAZIA],
    ['/documentos', 'Título', '/comunicacao/documentos/', 'titulo', VAZIA],
    ['/admin/usuarios', 'Buscar por nome, usuário ou e-mail', '/acesso/usuarios/', 'busca', []],
  ])('%s', async (tela, rotulo, rota, nome, vazia) => {
    const limite = ['/acesso/usuarios/', '/comunicacao/documentos/'].includes(rota) ? '' : '&limite=20'
    simularApi({
      ...ROTAS,
      'GET /financeiro/estornos/?limite=20': VAZIA,
      [`GET ${RESUMO}?busca=bola`]: total('10.00'),
      [`GET ${RESUMO}?busca=rede`]: total('20.00'),
      [`GET ${rota}?${nome}=bola${limite}`]: falhar,
      [`GET ${rota}?${nome}=rede${limite}`]: vazia,
    })
    abrirComEndereco(tela)
    const campo = (await screen.findAllByLabelText(rotulo))[0]
    await userEvent.type(campo, 'bola{Enter}')
    await screen.findByText(FALHA)
    await userEvent.clear(campo)
    await userEvent.type(campo, 'rede{Enter}')
    await screen.findByText('Nada encontrado para “rede”.')
    expect(screen.queryByText(FALHA)).not.toBeInTheDocument()
  })

  it('"Ver todas as entradas", depois de um endereço que não existe', async () => {
    simularApi({
      ...ROTAS,
      [`GET ${LISTA}${ID}/`]: falhar,
      [`GET ${LISTA}?limite=20`]: { itens: [ENTRADA], tem_mais: false },
      [`GET ${RESUMO}`]: total('5.00'),
    })
    abrirComEndereco(`/entradas?entrada=${ID}`)
    await screen.findByText(FALHA)
    await userEvent.click(screen.getByRole('button', { name: 'Ver todas as entradas' }))
    await screen.findByText('Sobra do frete')
    expect(screen.queryByText(FALHA)).not.toBeInTheDocument()
  })

  it('mas o do formulário aberto em Entradas fica', async () => {
    const recusa = 'Informe a origem.'
    simularApi({
      ...ROTAS,
      [`GET ${LISTA}?limite=20`]: VAZIA,
      [`GET ${LISTA}?situacao=VALIDADA&limite=20`]: { itens: [ENTRADA], tem_mais: false },
      [`GET ${RESUMO}`]: total('5.00'),
      [`POST ${LISTA}`]: erro(400, 'VALIDATION_ERROR', 'Confira os campos.', { origem: [recusa] }),
    })
    // O envio leva o comprovante, que o servidor simulado não lê.
    const responder = fetch
    vi.stubGlobal('fetch', (url: string, init: RequestInit = {}) =>
      responder(url, init.body instanceof FormData ? { ...init, body: undefined } : init),
    )
    abrirComEndereco('/entradas')
    fireEvent.submit(await screen.findByRole('form', { name: 'Registrar entrada' }))
    await screen.findByText(recusa)
    await userEvent.selectOptions(screen.getByLabelText('Situação'), 'VALIDADA')
    await screen.findByText('Sobra do frete')
    expect(screen.getByText(recusa)).toBeInTheDocument()
  })

  it('em Saídas, o dos estornos não sai com a lista de saídas', async () => {
    simularApi({
      ...ROTAS,
      'GET /financeiro/saidas/?limite=20': VAZIA,
      'GET /financeiro/saidas/?busca=rede&limite=20': VAZIA,
      'GET /financeiro/estornos/?limite=20': falhar,
    })
    abrirComEndereco('/saidas')
    await screen.findByText(FALHA)
    await userEvent.type(screen.getByLabelText('Buscar por descrição'), 'rede{Enter}')
    await screen.findByText('Nada encontrado para “rede”.')
    expect(screen.getByText(FALHA)).toBeInTheDocument()
  })

  it('em Usuários, o da ação não sai com a lista', async () => {
    const recusa = 'Não dá para desativar.'
    simularApi({
      ...ROTAS,
      'GET /acesso/usuarios/': [DIRETOR],
      'GET /acesso/usuarios/?situacao=ATIVO': [DIRETOR],
      'POST /acesso/usuarios/u-1/desativar/': erro(409, 'FALHA_DE_TESTE', recusa),
    })
    const endereco = abrirComEndereco('/admin/usuarios')
    await userEvent.click(await screen.findByRole('button', { name: 'Desativar' }))
    const dialogo = await screen.findByRole('dialog')
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Desativar' }))
    await screen.findByText(recusa)
    await userEvent.selectOptions(screen.getByLabelText('Situação'), 'ATIVO')
    await waitFor(() => expect(endereco()).toBe('/admin/usuarios?situacao=ATIVO'))
    await waitFor(() => new Promise((ok) => setTimeout(ok, 50)))
    expect(screen.getByText(recusa)).toBeInTheDocument()
  })
})
