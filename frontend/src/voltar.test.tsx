import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { simularApi } from './test/api'
import {
  AGORA,
  BIA,
  COMO_ADMIN,
  REFERENCIAS_DE_GASTOS,
  avisoPara,
  cobranca,
  detalheDaCobranca,
  detalheDaSaida,
  evento,
} from './test/dados'
import { abrirComEndereco } from './test/navegar'

const ID = '0c1f2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b'
const ENTRADA = {
  id: ID,
  tipo: 'DEVOLUCAO',
  categoria_id: 'cat-1',
  categoria_nome: 'Diversos',
  saida_id: 's-1',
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
const COMUNICADO = {
  id: 'n1',
  tipo: 'COMUNICADO',
  titulo: 'Aviso n1',
  texto: 'Texto',
  autor: BIA,
  situacao: 'PUBLICADO',
  fixado: false,
  fixado_em: null,
  publicado_em: AGORA,
  editado: false,
  editado_em: null,
  despublicado: null,
  documentos: [],
  reacoes: {
    contagem: { CIENTE: 0, DE_ACORDO: 0, DUVIDA: 0, COMEMORACAO: 0 },
    minha: null,
    quem: { CIENTE: [], DE_ACORDO: [], DUVIDA: [], COMEMORACAO: [] },
  },
  total_de_comentarios: 0,
  acoes: [],
}
const DOCUMENTO = {
  id: 'd1',
  tipo: 'DOCUMENTO',
  titulo: 'Estatuto',
  descricao: '',
  categoria: { id: 'c-1', nome: 'Institucional' },
  data_da_reuniao: null,
  enviado_por: BIA,
  situacao: 'VIGENTE',
  versao_atual: 1,
  arquivo: { nome: 'estatuto.pdf', mime: 'application/pdf', tamanho: 1024 },
  criado_em: AGORA,
  acoes: [],
  versoes: [],
  comunicados: [],
}
const DEVOLUCAO = {
  id: ID,
  valor: '40.00',
  data: '2026-11-05',
  situacao: 'EM_VALIDACAO',
  comprovante_disponivel: false,
  comprovante_nome: '',
  registrada_em: AGORA,
}

const ROTAS = {
  ...COMO_ADMIN,
  'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS,
  [`GET /financeiro/entradas/${ID}/`]: ENTRADA,
  [`GET /financeiro/entradas/${ID}/historico/`]: [],
  'GET /financeiro/cobrancas/x1/': detalheDaCobranca('x1'),
  'GET /financeiro/cobrancas/x1/historico/': [],
  'GET /financeiro/cobrancas/x2/': detalheDaCobranca('x2', { devedor: { id: 'u-0', nome: 'Ana Admin' } }),
  'GET /financeiro/cobrancas/x2/historico/': [],
  'GET /financeiro/saidas/s-1/': detalheDaSaida('s-1', { devolucoes: [DEVOLUCAO] }),
  'GET /financeiro/saidas/s-1/historico/': [],
  'GET /eventos/?limite=20': { itens: [evento()], tem_mais: false },
  'GET /eventos/ev-1/': evento({ acoes: ['editar'] }),
  'GET /eventos/ev-1/historico/': [],
  'GET /eventos/ev-1/saida/': { saida: null },
  'GET /eventos/referencias/': {
    categorias: [{ id: 'cat-1', nome: 'Jogo' }],
    aprovadores_eventos: [],
    precisa_indicar_aprovador: false,
    aprovadores_elegiveis: [],
  },
  'POST /eventos/ev-1/editar/': evento({ acoes: ['editar'] }),
  'GET /comunicacao/comunicados/': { fixados: [], itens: [COMUNICADO], tem_mais: false },
  'GET /comunicacao/comunicados/n1/': COMUNICADO,
  'GET /comunicacao/comunicados/n1/comentarios/': { itens: [], tem_mais: false },
  'POST /comunicacao/comunicados/': () => [201, COMUNICADO],
  'GET /comunicacao/documentos/': { itens: [], tem_mais: false },
  'GET /comunicacao/documentos/d1/': DOCUMENTO,
}

afterEach(() => vi.unstubAllGlobals())

const titulo = (name: string) => screen.findByRole('heading', { level: 1, name })
const voltar = () => screen.getByRole('link', { name: 'Voltar' })

describe('quem chega direto pelo link volta à lista do item', () => {
  it.each([
    [`/entradas/${ID}`, 'Entrada: devolução', 'Voltar às entradas', '/entradas'],
    ['/eventos/ev-1', 'Jogo', 'Voltar ao calendário', '/eventos'],
    ['/feed/n1', 'Aviso n1', 'Voltar ao feed', '/feed'],
    ['/documentos/d1', 'Estatuto', 'Voltar aos documentos', '/documentos'],
    ['/saidas/s-1', 'Fretamento s-1', 'Voltar às saídas', '/saidas'],
    ['/cobrancas/x1', 'Mensalidade x1', 'Voltar às cobranças', '/cobrancas'],
    ['/cobrancas/x2', 'Mensalidade x2', 'Voltar às minhas cobranças', '/minhas-cobrancas'],
  ])('%s', async (caminho, nome, texto, destino) => {
    simularApi(ROTAS)
    const endereco = abrirComEndereco(caminho)
    await titulo(nome)
    const link = screen.getByRole('link', { name: texto })
    expect(link).toHaveAttribute('href', destino)
    await userEvent.click(link)
    expect(endereco()).toBe(destino)
  })

  it('o item que não abre também tem a volta', async () => {
    simularApi(COMO_ADMIN)
    abrirComEndereco('/documentos/zz')
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Voltar aos documentos' })).toBeInTheDocument()
  })
})

describe('trocar o endereço da primeira tela não cria uma volta que não existe', () => {
  const usuarios = { ...ROTAS, 'GET /acesso/usuarios/': [], 'GET /acesso/usuarios/?busca=bia': [] }

  it('depois de buscar', async () => {
    simularApi(usuarios)
    const endereco = abrirComEndereco('/admin/usuarios')
    await userEvent.type(await screen.findByLabelText('Buscar por nome, usuário ou e-mail'), 'bia{Enter}')
    await screen.findByText('Nada encontrado para “bia”.')
    await userEvent.click(voltar())
    await waitFor(() => expect(endereco()).toBe('/'))
  })

  it('depois de filtrar', async () => {
    simularApi(usuarios)
    const endereco = abrirComEndereco('/admin/usuarios')
    await userEvent.selectOptions(await screen.findByLabelText('Situação'), 'INATIVO')
    await waitFor(() => expect(endereco()).toBe('/admin/usuarios?situacao=INATIVO'))
    await userEvent.click(voltar())
    await waitFor(() => expect(endereco()).toBe('/'))
  })

  it.each([
    ['/admin/usuarios', 'Usuários'],
    ['/admin/convites', 'Convites'],
    ['/preferencias', 'Preferências'],
  ])('depois de clicar no próprio item do menu: %s', async (caminho, item) => {
    simularApi(usuarios)
    const endereco = abrirComEndereco(caminho)
    await userEvent.click(await screen.findByRole('link', { name: item }))
    await userEvent.click(voltar())
    await waitFor(() => expect(endereco()).toBe('/'))
  })
})

describe('quem veio de outra tela volta para ela', () => {
  it('o aviso do sino sobre o item já aberto não pede dois "Voltar"', async () => {
    simularApi({
      ...ROTAS,
      ...avisoPara('/cobrancas/x1'),
      'GET /financeiro/cobrancas/?limite=20': { itens: [cobranca('x1')], tem_mais: false },
    })
    const endereco = abrirComEndereco('/cobrancas')
    await userEvent.click(await screen.findByRole('link', { name: 'Mensalidade x1' }))
    await titulo('Mensalidade x1')
    await userEvent.click(screen.getByRole('button', { name: /^Notificações/ }))
    await userEvent.click(await screen.findByRole('button', { name: /Aviso do sino/ }))
    await waitFor(() => expect(screen.queryByText('Aviso do sino')).not.toBeInTheDocument())
    await userEvent.click(voltar())
    await waitFor(() => expect(endereco()).toBe('/cobrancas'))
  })

  it('da saída, a solicitação volta à saída', async () => {
    simularApi(ROTAS)
    const endereco = abrirComEndereco('/saidas/s-1')
    await titulo('Fretamento s-1')
    await userEvent.click(screen.getByRole('link', { name: 'Ver a solicitação' }))
    await userEvent.click(await screen.findByRole('link', { name: 'Voltar' }))
    await waitFor(() => expect(endereco()).toBe('/saidas/s-1'))
  })

  it('depois de publicar, "Voltar" não reabre o formulário', async () => {
    simularApi(ROTAS)
    const user = userEvent.setup()
    const endereco = abrirComEndereco('/feed')
    await titulo('Feed')
    await user.click(screen.getByRole('link', { name: 'Publicar comunicado' }))
    const formulario = within(await screen.findByRole('form', { name: 'Publicar comunicado' }))
    await user.click(formulario.getByRole('button', { name: 'Publicar' }))
    await titulo('Aviso n1')
    await user.click(voltar())
    await waitFor(() => expect(endereco()).toBe('/feed'))
  })

  it('o formulário aberto direto pelo link deixa a volta para a lista', async () => {
    simularApi(ROTAS)
    abrirComEndereco('/feed/novo')
    await userEvent.click(await screen.findByRole('button', { name: 'Publicar' }))
    await titulo('Aviso n1')
    expect(screen.getByRole('link', { name: 'Voltar ao feed' })).toHaveAttribute('href', '/feed')
  })

  it('depois de editar, "Voltar" vai à lista de onde a pessoa veio', async () => {
    simularApi(ROTAS)
    const user = userEvent.setup()
    const endereco = abrirComEndereco('/eventos/historico')
    await user.click(await screen.findByRole('link', { name: 'Jogo' }))
    await user.click(await screen.findByRole('link', { name: 'Editar evento' }))
    await user.click(await screen.findByRole('button', { name: 'Salvar edição' }))
    await titulo('Jogo')
    expect(endereco()).toBe('/eventos/ev-1')
    await user.click(voltar())
    await waitFor(() => expect(endereco()).toBe('/eventos/historico'))
  })
})

describe('validar a devolução a partir da saída', () => {
  it('abre as entradas só com ela, pronta para validar, e deixa ver todas', async () => {
    const chamadas = simularApi({
      ...ROTAS,
      'GET /financeiro/entradas/?limite=20': { itens: [], tem_mais: false },
    })
    const endereco = abrirComEndereco('/saidas/s-1')
    await titulo('Fretamento s-1')
    await userEvent.click(screen.getByRole('link', { name: 'Validar nas entradas' }))
    expect(endereco()).toBe(`/entradas?entrada=${ID}`)
    expect(await screen.findByText('Sobra do frete')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Validar' })).toBeInTheDocument()
    expect(chamadas.some((c) => c.caminho === '/financeiro/entradas/?limite=20')).toBe(false)
    await userEvent.click(screen.getByRole('button', { name: 'Ver todas as entradas' }))
    expect(endereco()).toBe('/entradas')
    expect(screen.queryByRole('button', { name: 'Ver todas as entradas' })).not.toBeInTheDocument()
  })
})
