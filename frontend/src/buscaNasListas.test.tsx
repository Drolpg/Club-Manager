import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ADMIN, DIRETOR, simularApi, type Chamada } from './test/api'
import { COMO_ADMIN, REFERENCIAS_DE_GASTOS, VAZIA, avisoPara, cobranca } from './test/dados'
import { abrirComEndereco } from './test/navegar'
import { segurar } from './test/segurar'

/** A única sem a busca no endereço: ela pode ter nome ou e-mail. */
const USUARIOS = '/admin/usuarios'
const FEED_VAZIO = { ...VAZIA, fixados: [] }

/** Tela, campo, rota da lista (sem a busca) e o que a API responde quando não acha nada. */
const LISTAS: [string, string, string, unknown][] = [
  ['/solicitacoes', 'Buscar por resumo', '/aprovacoes/solicitacoes/', VAZIA],
  [
    '/lancamentos',
    'Buscar por descrição, pessoa, setor ou origem',
    '/financeiro/lancamentos/',
    VAZIA,
  ],
  ['/cobrancas', 'Buscar por descrição', '/financeiro/cobrancas/', VAZIA],
  ['/saidas', 'Buscar por descrição', '/financeiro/saidas/', VAZIA],
  ['/entradas', 'Buscar por origem', '/financeiro/entradas/', VAZIA],
  ['/eventos/historico', 'Buscar por título ou local', '/eventos/', VAZIA],
  ['/admin/usuarios', 'Buscar por nome, usuário ou e-mail', '/acesso/usuarios/', []],
  ['/feed', 'Buscar por título ou texto', '/comunicacao/comunicados/', FEED_VAZIO],
]
const NA_URL = LISTAS.filter(([tela]) => tela !== USUARIOS)
const SEM_LIMITE = ['/acesso/usuarios/', '/comunicacao/comunicados/', '/financeiro/lancamentos/']
const PAGINADA = (rota: string) => !SEM_LIMITE.includes(rota)
const comBusca = (rota: string, busca: string) =>
  `GET ${rota}?busca=${busca}${PAGINADA(rota) ? '&limite=20' : ''}`

const ROTAS = {
  ...COMO_ADMIN,
  'GET /aprovacoes/tipos/': [],
  'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS,
  'GET /financeiro/cobrancas/?limite=20': { itens: [cobranca('x1')], tem_mais: true },
}

const buscas = (chamadas: Chamada[], rota: string) =>
  chamadas.filter(
    (c) => c.metodo === 'GET' && c.caminho.startsWith(`${rota}?`) && c.caminho.includes('busca='),
  )

afterEach(() => vi.unstubAllGlobals())

describe('busca nas listas', () => {
  it.each(LISTAS)('%s procura, guarda no endereço e diz que não achou', async (tela, rotulo, rota, vazia) => {
    const chamadas = simularApi({ ...ROTAS, [comBusca(rota, 'bola')]: vazia })
    const endereco = abrirComEndereco(tela)
    await userEvent.type(await screen.findByLabelText(rotulo), ' bola {Enter}')
    expect(await screen.findByText('Nada encontrado para “bola”.')).toBeInTheDocument()
    expect(endereco()).toBe(tela === USUARIOS ? tela : `${tela}?busca=bola`)
    expect(buscas(chamadas, rota)).toHaveLength(1)
    expect(screen.getByText('Filtros (1 ativo)')).toBeInTheDocument()
  })

  it.each(NA_URL)('%s aberta com a busca no endereço', async (tela, rotulo, rota, vazia) => {
    const chamadas = simularApi({ ...ROTAS, [comBusca(rota, 'bola')]: vazia })
    abrirComEndereco(`${tela}?busca=bola`)
    expect(await screen.findByLabelText(rotulo)).toHaveValue('bola')
    expect(await screen.findByText('Nada encontrado para “bola”.')).toBeInTheDocument()
    expect(buscas(chamadas, rota)).toHaveLength(1)
  })

  it.each(LISTAS)('%s ignora no endereço a busca que a API recusaria', async (tela, rotulo, rota) => {
    for (const ruim of ['b', 'b'.repeat(101)]) {
      const chamadas = simularApi(ROTAS)
      abrirComEndereco(`${tela}?busca=${ruim}`)
      expect((await screen.findAllByLabelText(rotulo)).at(-1)).toHaveValue('')
      expect(buscas(chamadas, rota)).toHaveLength(0)
    }
  })
})

describe('regras comuns da busca', () => {
  const COBRANCAS = '/financeiro/cobrancas/'
  const campo = () => screen.findByLabelText('Buscar por descrição')
  const anuncio = (texto: string) =>
    waitFor(() => expect(screen.getAllByRole('status').map((s) => s.textContent)).toContain(texto))

  it('diz quantos achou, e que há mais quando há outra página', async () => {
    simularApi({
      ...ROTAS,
      [comBusca(COBRANCAS, 'bola')]: { itens: [cobranca('b1'), cobranca('b2')], tem_mais: true },
      [`GET ${COBRANCAS}?busca=bola&antes=b2&limite=20`]: { itens: [cobranca('b3')], tem_mais: false },
      [comBusca(COBRANCAS, 'rede')]: { itens: [cobranca('r1')], tem_mais: false },
    })
    abrirComEndereco('/cobrancas')
    await userEvent.type(await campo(), 'bola{Enter}')
    await anuncio('Mais de 2 resultados para “bola”.')
    await userEvent.click(screen.getByRole('button', { name: 'Carregar mais' }))
    await anuncio('3 resultados para “bola”.')
    await userEvent.clear(await campo())
    await userEvent.type(await campo(), 'rede{Enter}')
    await anuncio('1 resultado para “rede”.')
  })

  it('com uma letra não consulta, e de duas para uma a lista volta inteira', async () => {
    const chamadas = simularApi({ ...ROTAS, [comBusca(COBRANCAS, 'bo')]: VAZIA })
    const endereco = abrirComEndereco('/cobrancas')
    await userEvent.type(await campo(), 'b{Enter}')
    expect(buscas(chamadas, COBRANCAS)).toHaveLength(0)
    await userEvent.type(await campo(), 'o{Enter}')
    await screen.findByText('Nada encontrado para “bo”.')
    await userEvent.type(await campo(), '{Backspace}{Enter}')
    expect(await screen.findByRole('link', { name: 'Mensalidade x1' })).toBeInTheDocument()
    expect(endereco()).toBe('/cobrancas')
    expect(await campo()).toHaveValue('b')
  })

  it('o botão do campo apaga a busca na hora, avisa e deixa o foco no campo', async () => {
    simularApi({ ...ROTAS, [comBusca(COBRANCAS, 'bola')]: VAZIA })
    const endereco = abrirComEndereco('/cobrancas')
    expect(await campo()).toHaveValue('')
    expect(screen.queryByRole('button', { name: 'Limpar busca' })).not.toBeInTheDocument()
    await userEvent.type(await campo(), 'bola{Enter}')
    await screen.findByText('Nada encontrado para “bola”.')
    await userEvent.click(screen.getByRole('button', { name: 'Limpar busca' }))
    await anuncio('Busca limpa. Lista atualizada.')
    expect(endereco()).toBe('/cobrancas')
    expect(await campo()).toHaveFocus()
    expect(await screen.findByRole('link', { name: 'Mensalidade x1' })).toBeInTheDocument()
  })

  it('em Lançamentos, a busca vale na hora e não perde os filtros que esperam', async () => {
    const chamadas = simularApi({ ...ROTAS, [comBusca('/financeiro/lancamentos/', 'bola')]: VAZIA })
    abrirComEndereco('/lancamentos')
    fireEvent.change(await screen.findByLabelText('De'), { target: { value: '2026-11-01' } })
    const busca = screen.getByLabelText('Buscar por descrição, pessoa, setor ou origem')
    await userEvent.type(busca, 'bola{Enter}')
    await screen.findByText('Nada encontrado para “bola”.')
    expect(screen.getByLabelText('De')).toHaveValue('2026-11-01')
    expect(chamadas.some((c) => c.caminho.includes('de=2026'))).toBe(false)
    await userEvent.click(screen.getByRole('button', { name: 'Filtrar' }))
    await waitFor(() => {
      const ultima = buscas(chamadas, '/financeiro/lancamentos/').at(-1)?.caminho
      expect(ultima).toContain('busca=bola')
      expect(ultima).toContain('de=2026-11-01')
    })
  })

  it('o total do alto de Entradas acompanha a busca, sem a situação', async () => {
    simularApi({
      ...ROTAS,
      'GET /financeiro/entradas/resumo/?busca=bola': { quantidade: 2, total: '70.00' },
    })
    abrirComEndereco('/entradas?busca=bola&situacao=REJEITADA')
    expect(await screen.findByText(/^Total validado: R\$\s70,00 \(2\)$/)).toBeInTheDocument()
  })

  it('Documentos também diz o que achou', async () => {
    simularApi({ ...ROTAS, 'GET /comunicacao/documentos/?titulo=ata': VAZIA })
    abrirComEndereco('/documentos?titulo=ata')
    expect(await screen.findByText('Nada encontrado para “ata”.')).toBeInTheDocument()
  })

  it('o texto buscado não vai para o console nem para o armazenamento', async () => {
    const escritos: unknown[] = []
    const espioes = (['log', 'info', 'warn', 'error', 'debug'] as const).map((nivel) =>
      vi.spyOn(console, nivel).mockImplementation((...partes) => void escritos.push(...partes)),
    )
    const guardar = vi.spyOn(Storage.prototype, 'setItem')
    simularApi({ ...ROTAS, [comBusca(COBRANCAS, 'segredo')]: VAZIA })
    abrirComEndereco('/cobrancas')
    await userEvent.type(await campo(), 'segredo{Enter}')
    await screen.findByText('Nada encontrado para “segredo”.')
    expect(JSON.stringify([escritos.map(String), guardar.mock.calls])).not.toContain('segredo')
    ;[...espioes, guardar].forEach((espiao) => espiao.mockRestore())
  })
})

describe('a busca de Usuários fica só na memória', () => {
  const rotas = {
    ...ROTAS,
    'GET /acesso/usuarios/': [ADMIN, DIRETOR],
    'GET /acesso/usuarios/?busca=bia': [DIRETOR],
    'GET /acesso/usuarios/?busca=bia&situacao=ATIVO': [DIRETOR],
  }
  const campo = () => screen.findByLabelText('Buscar por nome, usuário ou e-mail')

  it('volta com o item, some pelo menu e nunca vai para o histórico', async () => {
    simularApi(rotas)
    const empilhar = vi.spyOn(window.history, 'pushState')
    const trocar = vi.spyOn(window.history, 'replaceState')
    const endereco = abrirComEndereco(USUARIOS)
    await userEvent.type(await campo(), 'bia{Enter}')
    await screen.findByText('1 resultado para “bia”.')
    await userEvent.selectOptions(screen.getByLabelText('Situação'), 'ATIVO')
    await waitFor(() => expect(endereco()).toBe(`${USUARIOS}?situacao=ATIVO`))
    expect(await campo()).toHaveValue('bia')

    await userEvent.click(await screen.findByRole('link', { name: DIRETOR.nome }))
    await waitFor(() => expect(endereco()).toBe(`${USUARIOS}/u-1`))
    await userEvent.click(await screen.findByRole('link', { name: /^Voltar/ }))
    expect(await screen.findByText('1 resultado para “bia”.')).toBeInTheDocument()
    expect(await campo()).toHaveValue('bia')

    await userEvent.click(screen.getByRole('link', { name: 'Usuários' }))
    expect(await campo()).toHaveValue('')
    expect(JSON.stringify([empilhar.mock.calls, trocar.mock.calls])).not.toContain('bia')
    empilhar.mockRestore()
    trocar.mockRestore()
  })

  it('no endereço, é ignorada', async () => {
    const chamadas = simularApi(rotas)
    abrirComEndereco(`${USUARIOS}?busca=bia`)
    await screen.findByRole('link', { name: ADMIN.nome })
    expect(await campo()).toHaveValue('')
    expect(buscas(chamadas, '/acesso/usuarios/')).toHaveLength(0)
  })
})

describe('filtros novos', () => {
  it('Usuários por situação, junto da busca', async () => {
    simularApi({
      ...ROTAS,
      'GET /acesso/usuarios/': [ADMIN, DIRETOR],
      'GET /acesso/usuarios/?situacao=INATIVO': [],
      'GET /acesso/usuarios/?busca=bia&situacao=INATIVO': [{ ...DIRETOR, situacao: 'INATIVO' }],
    })
    const endereco = abrirComEndereco('/admin/usuarios')
    await screen.findByRole('link', { name: DIRETOR.nome })
    await userEvent.selectOptions(screen.getByLabelText('Situação'), 'INATIVO')
    expect(await screen.findByText('Nenhum usuário encontrado.')).toBeInTheDocument()
    expect(endereco()).toBe('/admin/usuarios?situacao=INATIVO')
    await userEvent.type(screen.getByLabelText('Buscar por nome, usuário ou e-mail'), 'bia{Enter}')
    expect(await screen.findByRole('link', { name: DIRETOR.nome })).toBeInTheDocument()
    expect(screen.getByText('Filtros (2 ativos)')).toBeInTheDocument()
  })

  it('Feed por tipo, na lista e na página seguinte', async () => {
    const item = (id: string) => ({
      id,
      tipo: 'PAUTA',
      titulo: `Pauta ${id}`,
      texto: 'Texto',
      autor: { id: 'u-1', nome: 'Bia Diretora' },
      situacao: 'PUBLICADO',
      publicado_em: '2026-11-10T12:00:00Z',
      documentos: [],
      reacoes: { contagem: {}, minha: null },
      total_de_comentarios: 0,
      acoes: [],
    })
    simularApi({
      ...ROTAS,
      'GET /comunicacao/comunicados/': FEED_VAZIO,
      'GET /comunicacao/comunicados/?tipo=PAUTA': { fixados: [], itens: [item('p1')], tem_mais: true },
      'GET /comunicacao/comunicados/?tipo=PAUTA&antes=p1': {
        fixados: [],
        itens: [item('p2')],
        tem_mais: false,
      },
    })
    const endereco = abrirComEndereco('/feed')
    await userEvent.selectOptions(await screen.findByLabelText('Tipo'), 'PAUTA')
    expect(await screen.findByRole('link', { name: 'Pauta p1' })).toBeInTheDocument()
    expect(endereco()).toBe('/feed?tipo=PAUTA')
    await userEvent.click(screen.getByRole('button', { name: 'Carregar mais' }))
    expect(await screen.findByRole('link', { name: 'Pauta p2' })).toBeInTheDocument()
  })

  it.each([
    ['/admin/usuarios?situacao=NADA', '/acesso/usuarios/'],
    ['/feed?tipo=NADA', '/comunicacao/comunicados/'],
  ])('%s: o valor desconhecido é ignorado', async (tela, rota) => {
    const chamadas = simularApi(ROTAS)
    abrirComEndereco(tela)
    await waitFor(() => expect(chamadas.map((c) => c.caminho)).toContain(rota))
  })

  it('"Só não lidas" filtra a caixa e continua marcado ao reabrir', async () => {
    const aviso = { ...avisoPara('/perfil')['GET /notificacoes/?limite=20'].itens[0], lida_em: null }
    const lida = { ...aviso, id: 'n-0', titulo: 'Já lida', lida_em: '2026-11-10T12:00:00Z' }
    simularApi({
      ...ROTAS,
      'GET /notificacoes/?limite=20': { itens: [aviso, lida], tem_mais: false },
      'GET /notificacoes/?limite=20&nao_lidas=1': { itens: [aviso], tem_mais: false },
      'POST /notificacoes/ler-todas/': { marcadas: 1 },
    })
    abrirComEndereco('/perfil')
    await userEvent.click(await screen.findByRole('button', { name: /^Notificações/ }))
    const caixa = () => within(screen.getByRole('region', { name: 'Caixa de notificações' }))
    await caixa().findByText('Já lida')
    await userEvent.click(caixa().getByRole('checkbox', { name: 'Só não lidas' }))
    await waitFor(() => expect(caixa().queryByText('Já lida')).not.toBeInTheDocument())
    expect(await caixa().findByText('Aviso do sino')).toBeInTheDocument()

    await userEvent.click(caixa().getByRole('button', { name: 'Fechar' }))
    await userEvent.click(screen.getByRole('button', { name: /^Notificações/ }))
    expect(caixa().getByRole('checkbox', { name: 'Só não lidas' })).toBeChecked()
    await caixa().findByText('Aviso do sino')

    await userEvent.click(caixa().getByRole('button', { name: 'Marcar todas como lidas' }))
    expect(await caixa().findByText('Nenhuma notificação não lida.')).toBeInTheDocument()
  })

  it('tirar o filtro antes de "Marcar todas" responder não esvazia a caixa', async () => {
    const aviso = avisoPara('/perfil')['GET /notificacoes/?limite=20']
    simularApi({
      ...ROTAS,
      'GET /notificacoes/?limite=20': aviso,
      'GET /notificacoes/?limite=20&nao_lidas=1': aviso,
      'POST /notificacoes/ler-todas/': { marcadas: 1 },
    })
    abrirComEndereco('/perfil')
    await userEvent.click(await screen.findByRole('button', { name: /^Notificações/ }))
    const caixa = within(await screen.findByRole('region', { name: 'Caixa de notificações' }))
    await userEvent.click(caixa.getByRole('checkbox', { name: 'Só não lidas' }))
    await caixa.findByText('Aviso do sino')
    const marcar = segurar('POST /notificacoes/ler-todas/')
    await userEvent.click(caixa.getByRole('button', { name: 'Marcar todas como lidas' }))
    await userEvent.click(caixa.getByRole('checkbox', { name: 'Só não lidas' }))
    await caixa.findByText('Nova')
    marcar.soltar()
    await waitFor(() => expect(caixa.queryByText('Nova')).not.toBeInTheDocument())
    expect(caixa.getByText('Aviso do sino')).toBeInTheDocument()
  })
})
