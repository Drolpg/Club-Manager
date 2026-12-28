import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MARCA_PADRAO_NEUTRA } from './api/marca'
import { abrir } from './test/abrir'
import { DIRETOR, SEM_GOOGLE, simularApi } from './test/api'
import { confirmarNoDialogo } from './test/confirmar'
import { AGORA, BIA, COMO_ADMIN, cobranca, evento } from './test/dados'
import { segurar } from './test/segurar'

// Cada resposta só mexe no que é dela, e a mais velha não vale sobre a mais nova. A resposta simulada é
// calculada na hora do pedido, como no servidor: presa, ela chega com o estado antigo.

const RESUMO = { 'GET /notificacoes/resumo/': { nao_lidas: 0, mais_recente_id: null } }
const pagina = (item: unknown, tem_mais = false) => ({ itens: [item], tem_mais })

/** Solta a resposta presa e deixa o React desenhar o que ela trouxe. */
async function chegar(presa: { soltar: () => void }) {
  await act(async () => presa.soltar())
  await act(async () => undefined)
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.removeItem('cm_tema')
})

describe.each([
  ['evento', '/admin/categorias-de-evento', '/eventos/categorias/'],
  ['documento', '/admin/categorias-de-documento', '/comunicacao/categorias/'],
])('categorias de %s', (_nome, tela, rota) => {
  it('criar antes de a lista chegar não some com as que já existem', async () => {
    simularApi({
      ...COMO_ADMIN,
      [`GET ${rota}?todas=1`]: [{ id: 'c-1', nome: 'Antiga', ativa: true }],
      [`POST ${rota}`]: [201, { id: 'c-2', nome: 'Nova', ativa: true }],
    })
    const lista = segurar(`GET ${rota}?todas=1`)
    const criacao = segurar(`POST ${rota}`)
    const user = userEvent.setup()
    abrir(tela)

    await user.type(await screen.findByLabelText('Nova categoria'), 'Nova')
    await user.click(screen.getByRole('button', { name: 'Criar categoria' }))
    lista.soltar()
    expect(await screen.findByRole('listitem', { name: 'Antiga' })).toBeInTheDocument()
    criacao.soltar()

    expect(await screen.findByRole('listitem', { name: 'Nova' })).toBeInTheDocument()
    expect(screen.getByRole('listitem', { name: 'Antiga' })).toBeInTheDocument()
  })

  it('a lista que chega depois da criada mostra as duas', async () => {
    simularApi({
      ...COMO_ADMIN,
      [`GET ${rota}?todas=1`]: [{ id: 'c-1', nome: 'Antiga', ativa: true }],
      [`POST ${rota}`]: [201, { id: 'c-2', nome: 'Nova', ativa: true }],
    })
    const lista = segurar(`GET ${rota}?todas=1`)
    const user = userEvent.setup()
    abrir(tela)

    await user.type(await screen.findByLabelText('Nova categoria'), 'Nova')
    await user.click(screen.getByRole('button', { name: 'Criar categoria' }))
    expect(await screen.findByRole('listitem', { name: 'Nova' })).toBeInTheDocument()
    await chegar(lista)

    expect(screen.getByRole('listitem', { name: 'Antiga' })).toBeInTheDocument()
    expect(screen.getAllByRole('listitem', { name: 'Nova' })).toHaveLength(1)
  })

  it('renomear uma não desfaz a que mudou durante a espera', async () => {
    simularApi({
      ...COMO_ADMIN,
      [`GET ${rota}?todas=1`]: [
        { id: 'c-1', nome: 'Jogo', ativa: true },
        { id: 'c-2', nome: 'Festa', ativa: false },
      ],
      [`POST ${rota}c-1/editar/`]: { id: 'c-1', nome: 'Partida', ativa: true },
      [`POST ${rota}c-2/reativar/`]: { id: 'c-2', nome: 'Festa', ativa: true },
    })
    const edicao = segurar(`POST ${rota}c-1/editar/`)
    const user = userEvent.setup()
    abrir(tela)

    const jogo = within(await screen.findByRole('listitem', { name: 'Jogo' }))
    await user.click(jogo.getByRole('button', { name: 'Renomear' }))
    const festa = within(screen.getByRole('listitem', { name: 'Festa' }))
    await user.click(festa.getByRole('button', { name: 'Reativar' }))
    expect(await festa.findByRole('button', { name: 'Desativar' })).toBeInTheDocument()
    await chegar(edicao)

    expect(screen.getByRole('listitem', { name: 'Partida' })).toBeInTheDocument()
    expect(festa.getByRole('button', { name: 'Desativar' })).toBeInTheDocument()
  })

  it('na mesma categoria, a resposta mais velha não desfaz a mais nova', async () => {
    simularApi({
      ...COMO_ADMIN,
      [`GET ${rota}?todas=1`]: [{ id: 'c-1', nome: 'Jogo', ativa: true }],
      [`POST ${rota}c-1/editar/`]: { id: 'c-1', nome: 'Jogo', ativa: true },
      [`POST ${rota}c-1/desativar/`]: { id: 'c-1', nome: 'Jogo', ativa: false },
    })
    const edicao = segurar(`POST ${rota}c-1/editar/`)
    const user = userEvent.setup()
    abrir(tela)

    await user.click(await screen.findByRole('button', { name: 'Renomear' }))
    await user.click(screen.getByRole('button', { name: 'Desativar' }))
    await confirmarNoDialogo(user, 'Desativar')
    expect(await screen.findByText('Inativa')).toBeInTheDocument()
    await chegar(edicao)

    expect(screen.getByText('Inativa')).toBeInTheDocument()
  })
})

describe('perfil', () => {
  const daCobranca = (id: string) => ({
    id,
    descricao: `Mensalidade ${id}`,
    categoria_nome: 'Mensalidade',
    valor: '150.00',
    vencimento: '2026-12-10',
    situacao: 'ABERTA',
    pagamentos: [],
  })
  const doEvento = (id: string) => ({
    id,
    titulo: `Evento ${id}`,
    inicio: '2026-12-12T19:30:00-03:00',
    local: 'Campo',
    categoria_nome: 'Jogo',
    situacao: 'PUBLICADO',
    papel: 'PROPONENTE',
    resposta: null,
  })
  const ROTAS = {
    'GET /acesso/sessao/': { usuario: { ...DIRETOR, tem_cargo: false } },
    ...SEM_GOOGLE,
    ...RESUMO,
    'GET /relatorios/perfil/': {
      dados: {
        id: 'u-1',
        nome: 'Bia Diretora',
        nome_de_usuario: 'bia',
        email: 'bia@exemplo.com',
        telefone: '',
        ativo: true,
        admin: false,
        cadastrado_em: '2026-11-01T10:00:00-03:00',
        cargo: null,
        setores: [],
      },
      cobrancas: { itens: [daCobranca('c2')], tem_mais: true },
      eventos: { itens: [doEvento('e2')], tem_mais: true },
      notificacoes: { nao_lidas: 0 },
    },
    'GET /relatorios/perfil/cobrancas/?antes=c2': pagina(daCobranca('c1')),
    'GET /relatorios/perfil/eventos/?antes=e2': pagina(doEvento('e1')),
  }

  it('carregar mais cobranças e eventos ao mesmo tempo mostra os dois', async () => {
    simularApi(ROTAS)
    const cobrancas = segurar('GET /relatorios/perfil/cobrancas/?antes=c2')
    const eventos = segurar('GET /relatorios/perfil/eventos/?antes=e2')
    const user = userEvent.setup()
    abrir('/perfil')

    await user.click(await screen.findByRole('button', { name: 'Carregar mais cobranças' }))
    await user.click(screen.getByRole('button', { name: 'Carregar mais eventos' }))
    cobrancas.soltar()
    expect(await screen.findByText(/Mensalidade c1/)).toBeInTheDocument()
    eventos.soltar()

    expect(await screen.findByRole('link', { name: 'Evento e1' })).toBeInTheDocument()
    expect(screen.getByText(/Mensalidade c1/)).toBeInTheDocument()
    expect(within(document.body).queryByRole('button', { name: /Carregar mais/ })).not.toBeInTheDocument()
  })

  it('o telefone salvo não apaga as cobranças que chegaram durante a espera', async () => {
    simularApi({ ...ROTAS, 'POST /acesso/telefone/': { telefone: '11999990000' } })
    const telefone = segurar('POST /acesso/telefone/')
    const user = userEvent.setup()
    abrir('/perfil')

    await user.type(await screen.findByRole('textbox', { name: 'Telefone' }), '11999990000')
    await user.click(screen.getByRole('button', { name: 'Salvar telefone' }))
    await user.click(screen.getByRole('button', { name: 'Carregar mais cobranças' }))
    expect(await screen.findByText(/Mensalidade c1/)).toBeInTheDocument()
    await chegar(telefone)

    expect(screen.getByText('Telefone atualizado.')).toBeInTheDocument()
    expect(screen.getByText(/Mensalidade c1/)).toBeInTheDocument()
  })

  it('o telefone salvo antes não volta por cima do salvo depois', async () => {
    const respostas = ['11111111111', '22222222222']
    simularApi({ ...ROTAS, 'POST /acesso/telefone/': () => ({ telefone: respostas.shift() }) })
    const primeiro = segurar('POST /acesso/telefone/', 1)
    const user = userEvent.setup()
    abrir('/perfil')

    const campo = await screen.findByRole('textbox', { name: 'Telefone' })
    await user.type(campo, '11111111111')
    await user.click(screen.getByRole('button', { name: 'Salvar telefone' }))
    await user.clear(campo)
    await user.type(campo, '22222222222')
    await user.click(screen.getByRole('button', { name: 'Salvar telefone' }))
    expect(await screen.findByText('Telefone atualizado.')).toBeInTheDocument()
    await chegar(primeiro)

    expect(campo).toHaveValue('22222222222')
  })
})

describe('a primeira carga que atrasa não apaga o que a recarga trouxe', () => {
  it('cargos: o criado continua na tela', async () => {
    const cargos = [{ id: 'ca-1', nome: 'Tesoureiro', ativo: true }]
    simularApi({
      ...COMO_ADMIN,
      'GET /permissoes/cargos/': () => [...cargos],
      'POST /permissoes/cargos/': () => {
        cargos.push({ id: 'ca-2', nome: 'Secretário', ativo: true })
        return [201, cargos[1]]
      },
    })
    const primeira = segurar('GET /permissoes/cargos/', 1)
    const user = userEvent.setup()
    abrir('/admin/cargos')

    await user.type(await screen.findByLabelText('Novo cargo'), 'Secretário')
    await user.click(screen.getByRole('button', { name: 'Criar' }))
    expect(await screen.findByText('Secretário')).toBeInTheDocument()
    await chegar(primeira)

    expect(screen.getByText('Secretário')).toBeInTheDocument()
  })

  it('motivos de decisão: o criado continua na tela', async () => {
    const motivos: unknown[] = []
    const tipo = 'solicitacao.aprovar'
    const novo = { id: 'm-1', tipo_de_decisao: tipo, texto: 'Cabe no orçamento', ativo: true }
    simularApi({
      ...COMO_ADMIN,
      'GET /aprovacoes/tipos-de-decisao/': [{ codigo: tipo, nome: 'Aprovar solicitação' }],
      'GET /aprovacoes/motivos/?todos=1': () => [...motivos],
      'POST /aprovacoes/motivos/': () => {
        motivos.push(novo)
        return [201, novo]
      },
    })
    const primeira = segurar('GET /aprovacoes/motivos/?todos=1', 1)
    const user = userEvent.setup()
    abrir('/admin/motivos')

    await screen.findByRole('option', { name: 'Aprovar solicitação' })
    await user.selectOptions(screen.getByLabelText('Tipo de decisão'), 'solicitacao.aprovar')
    await user.type(screen.getByLabelText('Novo motivo'), 'Cabe no orçamento')
    await user.click(screen.getByRole('button', { name: 'Criar' }))
    expect(await screen.findByText('Cabe no orçamento')).toBeInTheDocument()
    await chegar(primeira)

    expect(screen.getByText('Cabe no orçamento')).toBeInTheDocument()
  })

  it('configuração financeira: a categoria criada continua na tela', async () => {
    const categorias: unknown[] = []
    const nova = { id: 'cat-2', nome: 'Rifa', natureza: 'ENTRADA', ativa: true, criada_em: AGORA }
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/categorias/?todas=1': () => [...categorias],
      'GET /financeiro/chaves-pix/?todas=1': [],
      'POST /financeiro/categorias/': () => {
        categorias.push(nova)
        return [201, nova]
      },
    })
    const primeira = segurar('GET /financeiro/categorias/?todas=1', 1)
    const user = userEvent.setup()
    abrir('/configuracao/financeiro')

    const formulario = within(await screen.findByRole('form', { name: /categoria/i }))
    await user.type(formulario.getByRole('textbox'), 'Rifa')
    await user.click(formulario.getByRole('button', { name: 'Criar categoria' }))
    expect(await screen.findByText(/Rifa/)).toBeInTheDocument()
    await chegar(primeira)

    expect(screen.getByText(/Rifa/)).toBeInTheDocument()
  })

  it('recorrências e suspensões: a suspensão criada continua na tela', async () => {
    const suspensoes: unknown[] = []
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/categorias/?natureza=ENTRADA': [],
      'GET /financeiro/chaves-pix/': [],
      'GET /financeiro/pessoas/?finalidade=devedor': [],
      'GET /financeiro/pessoas/?finalidade=suspensao': [BIA],
      'GET /financeiro/recorrencias/': [],
      'GET /financeiro/suspensoes/': () => [...suspensoes],
      'POST /financeiro/suspensoes/': () => {
        suspensoes.push({
          id: 'sus-1',
          diretor: BIA,
          recorrencia_id: null,
          inicio: '2026-12-01',
          fim: null,
          justificativa: 'Afastamento médico',
          situacao: 'VIGENTE',
          criada_em: AGORA,
          encerrada_em: null,
        })
        return [201, suspensoes[0]]
      },
    })
    const primeira = segurar('GET /financeiro/suspensoes/', 1)
    const user = userEvent.setup()
    abrir('/recorrencias')

    const formulario = within(await screen.findByRole('form', { name: 'Nova suspensão' }))
    await formulario.findByRole('option', { name: 'Bia Diretora' })
    await user.selectOptions(formulario.getByLabelText('Diretor'), 'u-1')
    await user.type(formulario.getByLabelText('Início'), '2026-12-01')
    await user.type(formulario.getByLabelText('Justificativa'), 'Afastamento médico')
    await user.click(formulario.getByRole('button', { name: 'Suspender' }))
    expect(await screen.findByRole('button', { name: 'Encerrar' })).toBeInTheDocument()
    await chegar(primeira)

    expect(screen.getByRole('button', { name: 'Encerrar' })).toBeInTheDocument()
  })

  it('permissões: a concessão revogada por último não volta', async () => {
    const concessao = (id: string, nome: string) => ({
      id,
      permissao: 'convites.gerenciar',
      alvo_tipo: 'CARGO',
      alvo: { id: `ca-${id}`, nome },
      concedida_em: AGORA,
      revogada_em: null,
    })
    let concessoes = [concessao('co-1', 'Tesoureiro'), concessao('co-2', 'Secretário')]
    const revogar = (id: string) => () => {
      const revogada = concessoes.find((c) => c.id === id)
      concessoes = concessoes.filter((c) => c.id !== id)
      return { ...revogada, revogada_em: AGORA }
    }
    simularApi({
      ...COMO_ADMIN,
      'GET /permissoes/catalogo/': [
        { codigo: 'convites.gerenciar', nome: 'Gerenciar convites', descricao: '' },
      ],
      'GET /permissoes/concessoes/': () => concessoes,
      'GET /permissoes/cargos/': [],
      'GET /permissoes/setores/': [],
      'GET /acesso/usuarios/': [],
      'POST /permissoes/concessoes/co-1/revogar/': revogar('co-1'),
      'POST /permissoes/concessoes/co-2/revogar/': revogar('co-2'),
    })
    const user = userEvent.setup()
    abrir('/admin/permissoes')
    const botaoDe = async (cargo: string) => {
      const linha = (await screen.findByText(`Cargo: ${cargo}`)).closest('tr')
      return within(linha as HTMLElement).getByRole('button', { name: 'Revogar' })
    }
    await botaoDe('Tesoureiro')
    const primeira = segurar('GET /permissoes/concessoes/', 1)

    await user.click(await botaoDe('Tesoureiro'))
    await confirmarNoDialogo(user, 'Revogar')
    await user.click(await botaoDe('Secretário'))
    await confirmarNoDialogo(user, 'Revogar')
    await waitFor(() => expect(screen.queryByText('Cargo: Secretário')).not.toBeInTheDocument())
    await chegar(primeira)

    expect(screen.queryByText('Cargo: Secretário')).not.toBeInTheDocument()
  })

  it('marca: o registro de quem acabou de salvar continua no histórico', async () => {
    const historico: unknown[] = []
    simularApi({
      ...COMO_ADMIN,
      'GET /marca/': MARCA_PADRAO_NEUTRA,
      'GET /marca/historico/?limite=20': () => ({ itens: [...historico], tem_mais: false }),
      'PUT /marca/': () => {
        historico.push({
          ator_id: 'u-0',
          acao: 'ATUALIZADA',
          item_tipo: 'MARCA',
          item_id: 'm-1',
          justificativa: 'Ajuste de paleta',
          dados: {},
          criado_em: AGORA,
        })
        return MARCA_PADRAO_NEUTRA
      },
    })
    const primeira = segurar('GET /marca/historico/?limite=20', 1)
    const user = userEvent.setup()
    abrir('/admin/marca')

    await user.type(await screen.findByLabelText('Nome do clube'), ' FC')
    await user.click(screen.getByRole('button', { name: 'Salvar identidade' }))
    expect(await screen.findByText('Ajuste de paleta')).toBeInTheDocument()
    await chegar(primeira)

    expect(screen.getByText('Ajuste de paleta')).toBeInTheDocument()
  })
})

describe('relatórios', () => {
  const pedido = (id: string, situacao: string) => ({
    id,
    tipo: 'EXTRATO',
    tipo_nome: `Extrato ${id}`,
    formato: 'PDF',
    parametros: {},
    situacao,
    pedido_em: AGORA,
    concluido_em: null,
    expira_em: null,
    disponivel: false,
    codigo_da_falha: '',
  })
  const ROTAS = {
    'GET /acesso/sessao/': { usuario: { ...DIRETOR, tem_cargo: true } },
    'GET /permissoes/minhas/': { cargo: null, setores: [], permissoes: [] },
    ...SEM_GOOGLE,
    ...RESUMO,
    'GET /relatorios/tipos/': [],
  }
  const passar = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))

  it('a consulta periódica não apaga os pedidos trazidos por "Carregar mais"', async () => {
    vi.useFakeTimers()
    simularApi({
      ...ROTAS,
      'GET /relatorios/pedidos/': pagina(pedido('p2', 'NA_FILA'), true),
      'GET /relatorios/pedidos/?antes=p2': pagina(pedido('p1', 'EXPIRADO')),
    })
    abrir('/relatorios')
    await passar(0)
    await act(async () => screen.getByRole('button', { name: 'Carregar mais' }).click())
    await passar(0)
    expect(screen.getByText('Extrato p1')).toBeInTheDocument()

    await passar(3000)

    expect(screen.getByText('Extrato p1')).toBeInTheDocument()
    expect(screen.getAllByText('Extrato p2')).toHaveLength(1)
    expect(screen.queryByRole('button', { name: 'Carregar mais' })).not.toBeInTheDocument()
  })

  it('a consulta que atrasa não volta a situação do pedido', async () => {
    vi.useFakeTimers()
    let situacao = 'NA_FILA'
    simularApi({ ...ROTAS, 'GET /relatorios/pedidos/': () => pagina(pedido('p1', situacao)) })
    abrir('/relatorios')
    await passar(0)
    const atrasada = segurar('GET /relatorios/pedidos/', 1)
    await passar(3000)
    situacao = 'EXPIRADO'
    await passar(3000)
    expect(screen.getByRole('button', { name: 'Pedir de novo' })).toBeInTheDocument()

    await chegar(atrasada)

    expect(screen.getByRole('button', { name: 'Pedir de novo' })).toBeInTheDocument()
  })
})

const comunicado = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  tipo: 'COMUNICADO',
  titulo: `Aviso ${id}`,
  texto: `Texto ${id}`,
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
  acoes: ['comentar'],
  ...extra,
})

describe('comentários do comunicado', () => {
  const comentario = (id: string, extra: Record<string, unknown> = {}) => ({
    id,
    autor: BIA,
    texto: `Comentário ${id}`,
    situacao: 'VISIVEL',
    criado_em: AGORA,
    editado: false,
    editado_em: null,
    oculto: null,
    acoes: [],
    ...extra,
  })
  const ROTA = '/comunicacao/comunicados/k1/comentarios/'
  const textos = () => screen.getAllByText(/^Comentário c\d$/).map((item) => item.textContent)

  async function comentar(user: UserEvent) {
    await user.type(await screen.findByLabelText('Seu comentário'), 'oi')
    await user.click(screen.getByRole('button', { name: 'Comentar' }))
  }

  it('comentar antes de a lista chegar mostra o novo e os antigos', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /comunicacao/comunicados/k1/': comunicado('k1'),
      [`GET ${ROTA}`]: pagina(comentario('c1')),
      [`POST ${ROTA}`]: [201, comentario('c2')],
    })
    const lista = segurar(`GET ${ROTA}`)
    abrir('/feed/k1')

    await comentar(userEvent.setup())
    expect(await screen.findByText('Comentário c2')).toBeInTheDocument()
    await chegar(lista)

    expect(textos()).toEqual(['Comentário c1', 'Comentário c2'])
  })

  it('a página que chega depois do comentário novo não o apaga nem o repete', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /comunicacao/comunicados/k1/': comunicado('k1'),
      [`GET ${ROTA}`]: pagina(comentario('c1'), true),
      [`GET ${ROTA}?depois=c1`]: { itens: [comentario('c2'), comentario('c3')], tem_mais: false },
      [`POST ${ROTA}`]: [201, comentario('c3')],
    })
    const seguinte = segurar(`GET ${ROTA}?depois=c1`)
    const user = userEvent.setup()
    abrir('/feed/k1')

    await user.click(await screen.findByRole('button', { name: 'Carregar mais comentários' }))
    await comentar(user)
    expect(await screen.findByText('Comentário c3')).toBeInTheDocument()
    await chegar(seguinte)

    expect(textos()).toEqual(['Comentário c1', 'Comentário c2', 'Comentário c3'])
  })

  it('reexibir um não apaga o comentário que chegou durante a espera', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /comunicacao/comunicados/k1/': comunicado('k1'),
      [`GET ${ROTA}`]: pagina(comentario('c1', { acoes: ['reexibir_comentario'] })),
      [`POST ${ROTA}`]: [201, comentario('c2')],
      'POST /comunicacao/comentarios/c1/reexibir/': comentario('c1'),
    })
    const acao = segurar('POST /comunicacao/comentarios/c1/reexibir/')
    const user = userEvent.setup()
    abrir('/feed/k1')

    await user.click(await screen.findByRole('button', { name: 'Reexibir' }))
    await comentar(user)
    expect(await screen.findByText('Comentário c2')).toBeInTheDocument()
    await chegar(acao)

    expect(textos()).toEqual(['Comentário c1', 'Comentário c2'])
  })
})

describe('comunicados despublicados', () => {
  it('republicar não apaga a página que chegou durante a espera', async () => {
    const despublicado = (id: string) =>
      comunicado(id, { despublicado: { por: BIA, em: AGORA, motivo: 'Erro' }, acoes: ['republicar'] })
    simularApi({
      ...COMO_ADMIN,
      'GET /comunicacao/comunicados/despublicados/': pagina(despublicado('k2'), true),
      'GET /comunicacao/comunicados/despublicados/?antes=k2': pagina(despublicado('k1')),
      'POST /comunicacao/comunicados/k2/republicar/': comunicado('k2'),
    })
    const acao = segurar('POST /comunicacao/comunicados/k2/republicar/')
    const user = userEvent.setup()
    abrir('/feed/despublicados')

    await user.click(await screen.findByRole('button', { name: 'Republicar' }))
    await user.click(screen.getByRole('button', { name: 'Carregar mais' }))
    expect(await screen.findByRole('article', { name: 'Aviso k1' })).toBeInTheDocument()
    await chegar(acao)

    expect(screen.queryByRole('article', { name: 'Aviso k2' })).not.toBeInTheDocument()
    expect(screen.getByRole('article', { name: 'Aviso k1' })).toBeInTheDocument()
  })
})

// O mesmo de `carregarMais.test.tsx`, nas listas que ainda não usavam `useCarregarMais`.
describe('a página do filtro anterior não entra na lista do filtro novo', () => {
  const filtrarPor = (rotulo: string, valor: string) => (user: UserEvent) =>
    user.selectOptions(screen.getAllByLabelText(rotulo)[0], valor)
  const entrada = (id: string) => ({
    id,
    tipo: 'SEM_DEVEDOR',
    categoria_id: 'cat-1',
    categoria_nome: 'Patrocínio',
    valor: '100.00',
    data: '2026-11-14',
    origem: `Item ${id}`,
    evidencia_texto: '',
    comprovante_disponivel: false,
    comprovante_nome: null,
    registrada_por: BIA,
    situacao: 'VALIDADA',
    decidido_por: null,
    motivo_texto: '',
    decisao_texto: '',
    registrada_em: AGORA,
    decidido_em: null,
    acoes: [],
  })

  it.each([
    {
      nome: 'documentos',
      tela: '/documentos',
      rotas: { 'GET /comunicacao/categorias/': [] },
      rota: '/comunicacao/documentos/',
      consultas: ['', '?antes=x1', '?tipo=ATA'],
      filtrar: filtrarPor('Tipo', 'ATA'),
      item: (id: string) => ({
        id,
        tipo: 'DOCUMENTO',
        titulo: `Item ${id}`,
        descricao: '',
        categoria: { id: 'c-1', nome: 'Institucional' },
        data_da_reuniao: null,
        enviado_por: BIA,
        situacao: 'VIGENTE',
        versao_atual: 1,
        arquivo: { nome: 'a.pdf', mime: 'application/pdf', tamanho: 1 },
        criado_em: AGORA,
        acoes: [],
      }),
    },
    {
      nome: 'histórico de eventos',
      tela: '/eventos/historico',
      rotas: { 'GET /eventos/categorias/': [] },
      rota: '/eventos/',
      consultas: ['?limite=20', '?antes=x1&limite=20', '?situacao=CANCELADO&limite=20'],
      filtrar: filtrarPor('Situação', 'CANCELADO'),
      item: (id: string) => evento({ id, titulo: `Item ${id}` }),
    },
    {
      nome: 'solicitações',
      tela: '/solicitacoes',
      rotas: { 'GET /aprovacoes/tipos/': [] },
      rota: '/aprovacoes/solicitacoes/',
      consultas: ['?limite=20', '?antes=x1&limite=20', '?situacao=APROVADA&limite=20'],
      filtrar: filtrarPor('Situação', 'APROVADA'),
      item: (id: string) => ({
        id,
        tipo: 'teste.pedido',
        tipo_nome: 'Pedido de teste',
        situacao: 'EM_ANALISE',
        solicitante: BIA,
        resumo: `Item ${id}`,
        valor: '10.00',
        numero_da_versao_atual: 1,
        aguardando_desde: AGORA,
        criada_em: AGORA,
        atualizada_em: AGORA,
      }),
    },
    {
      nome: 'entradas',
      tela: '/entradas',
      rotas: {
        'GET /financeiro/categorias/?natureza=ENTRADA': [],
        'GET /financeiro/entradas/resumo/': { quantidade: 0, total: '0.00' },
      },
      rota: '/financeiro/entradas/',
      consultas: ['?limite=20', '?antes=x1&limite=20', '?situacao=VALIDADA&limite=20'],
      filtrar: filtrarPor('Situação', 'VALIDADA'),
      item: entrada,
    },
    {
      nome: 'minhas cobranças',
      tela: '/minhas-cobrancas',
      rotas: {},
      rota: '/financeiro/minhas-cobrancas/',
      consultas: ['?limite=20', '?antes=x1&limite=20', '?situacao=PAGA&limite=20'],
      filtrar: filtrarPor('Situação', 'PAGA'),
      item: (id: string) => cobranca(id, { descricao: `Item ${id}` }),
    },
  ])('$nome', async ({ tela, rotas, rota, consultas, filtrar, item }) => {
    const [primeira, seguinte, filtrada] = consultas.map((consulta) => `GET ${rota}${consulta}`)
    simularApi({
      ...COMO_ADMIN,
      ...rotas,
      [primeira]: pagina(item('x1'), true),
      [seguinte]: pagina(item('x2')),
      [filtrada]: pagina(item('x9')),
    })
    const presa = segurar(seguinte)
    const user = userEvent.setup()
    abrir(tela)

    await user.click(await screen.findByRole('button', { name: 'Carregar mais' }))
    await filtrar(user)
    await waitFor(() => expect(screen.getAllByText(/Item x9/)).not.toHaveLength(0))
    await chegar(presa)

    expect(screen.queryAllByText(/Item x2/)).toHaveLength(0)
    expect(screen.queryAllByText(/Item x9/)).not.toHaveLength(0)
  })
})

describe('entradas: o detalhe pedido depois de uma queda', () => {
  const LISTA = 'GET /financeiro/entradas/?limite=20'
  const SEGUINTE = 'GET /financeiro/entradas/?antes=e1&limite=20'
  const detalhe = (id: string) => `GET /financeiro/entradas/${id}/`
  const cair = () => {
    throw new TypeError('Failed to fetch')
  }
  const entrada = (id: string) => ({
    id,
    tipo: 'SEM_DEVEDOR',
    categoria_id: 'cat-1',
    categoria_nome: 'Patrocínio',
    valor: '100.00',
    data: '2026-11-14',
    origem: `Item ${id}`,
    evidencia_texto: '',
    comprovante_disponivel: false,
    comprovante_nome: '',
    registrada_por: BIA,
    registrada_em: AGORA,
    situacao: 'EM_VALIDACAO',
    decisao: null,
    saida_id: null,
    estorno: null,
    acoes: ['validar'],
  })

  /** Duas entradas em validação. `validar` diz o que a API faz em cada envio: grava ou não, responde ou cai. */
  function preparar(validar: (envio: number) => { grava: boolean; cai: boolean }, porPagina = 2) {
    const banco = { e1: entrada('e1'), e2: entrada('e2') }
    let envios = 0
    const rotasDe = (id: 'e1' | 'e2') => ({
      [detalhe(id)]: () => banco[id],
      [`POST /financeiro/entradas/${id}/validar/`]: () => {
        envios += 1
        const { grava, cai } = validar(envios)
        if (grava) banco[id] = { ...banco[id], situacao: 'VALIDADA', acoes: ['estornar'] }
        return cai ? cair() : banco[id]
      },
    })
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/categorias/?natureza=ENTRADA': [],
      'GET /financeiro/entradas/resumo/': { quantidade: 0, total: '0.00' },
      'GET /aprovacoes/motivos/?tipo_de_decisao=financeiro.entrada_validar': [],
      [LISTA]: () => ({ itens: [banco.e1, banco.e2].slice(0, porPagina), tem_mais: porPagina < 2 }),
      [SEGUINTE]: () => pagina(banco.e2),
      ...rotasDe('e1'),
      ...rotasDe('e2'),
    })
  }

  const linha = (id: string) =>
    within(screen.getByText(`Item ${id}`).closest<HTMLElement>('li.ds-cartao')!)
  const confirmar = (id: string) => linha(id).getByRole('button', { name: 'Confirmar' })

  async function validar(user: UserEvent, id: string) {
    await screen.findByText(`Item ${id}`)
    await user.click(linha(id).getByRole('button', { name: 'Validar' }))
    await user.click(confirmar(id))
  }
  /** O botão só volta depois da queda, com o detalhe já pedido. */
  async function validarECair(user: UserEvent, id: string) {
    await validar(user, id)
    await waitFor(() => expect(confirmar(id)).toBeEnabled())
  }
  const esperarValidada = async (id: string) =>
    expect(await linha(id).findByRole('button', { name: 'Estornar' })).toBeInTheDocument()
  function conferirValidada(id: string) {
    expect(linha(id).getByRole('button', { name: 'Estornar' })).toBeInTheDocument()
    expect(linha(id).queryByRole('button', { name: 'Validar' })).not.toBeInTheDocument()
  }

  it('atrasado, não desfaz a validação aceita depois', async () => {
    preparar((envio) => (envio === 1 ? { grava: false, cai: true } : { grava: true, cai: false }))
    const presa = segurar(detalhe('e1'), 1)
    const user = userEvent.setup()
    abrir('/entradas')

    await validarECair(user, 'e1')
    await user.click(confirmar('e1'))
    await esperarValidada('e1')
    await chegar(presa)

    conferirValidada('e1')
  })

  it('atrasado, não desfaz o detalhe pedido na queda seguinte', async () => {
    preparar((envio) => ({ grava: envio === 2, cai: true }))
    const presa = segurar(detalhe('e1'), 1)
    const user = userEvent.setup()
    abrir('/entradas')

    await validarECair(user, 'e1')
    await user.click(confirmar('e1'))
    await esperarValidada('e1')
    await chegar(presa)

    conferirValidada('e1')
  })

  it('não é desfeito pela lista pedida antes dele, que ainda atualiza a outra entrada', async () => {
    preparar((envio) => ({ grava: true, cai: envio === 2 }))
    const user = userEvent.setup()
    abrir('/entradas')
    await screen.findByText('Item e1')
    const presa = segurar(LISTA, 1)

    await validar(user, 'e1')
    await waitFor(() => expect(screen.queryByRole('form', { name: 'Validar entrada' })).not.toBeInTheDocument())
    // O detalhe pedido na queda já mostra a entrada validada, e o formulário sai.
    await validar(user, 'e2')
    await esperarValidada('e2')
    await chegar(presa)

    conferirValidada('e1')
    conferirValidada('e2')
  })

  it('atrasado, não desfaz a entrada que voltou por "Carregar mais"', async () => {
    preparar((envio) => ({ grava: envio > 1, cai: envio === 1 }), 1)
    const presa = segurar(detalhe('e2'), 1)
    const user = userEvent.setup()
    abrir('/entradas')

    await user.click(await screen.findByRole('button', { name: 'Carregar mais' }))
    await validarECair(user, 'e2')
    await user.click(confirmar('e2'))
    await waitFor(() => expect(screen.queryByText('Item e2')).not.toBeInTheDocument())
    await user.click(await screen.findByRole('button', { name: 'Carregar mais' }))
    await screen.findByText('Item e2')
    await chegar(presa)

    conferirValidada('e2')
  })

  it('atrasado, ainda vale quando só o de outra entrada chegou antes', async () => {
    preparar(() => ({ grava: true, cai: true }))
    const presa = segurar(detalhe('e1'), 1)
    const user = userEvent.setup()
    abrir('/entradas')

    await validarECair(user, 'e1')
    await validar(user, 'e2')
    await esperarValidada('e2')
    await chegar(presa)

    conferirValidada('e1')
    conferirValidada('e2')
  })
})
