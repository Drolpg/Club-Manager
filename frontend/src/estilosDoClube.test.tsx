import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MARCA_PADRAO_NEUTRA, type EstiloDaGestao } from './api/marca'
import { abrir } from './test/abrir'
import { DIRETOR, SEM_GOOGLE, erro, simularApi } from './test/api'
import { confirmarNoDialogo } from './test/confirmar'
import { COMO_ADMIN } from './test/dados'

const id = (final: number) => `01890a5d-ac96-774b-bcce-b302099a805${final}`

function estilo(final: number, nome: string, resto: Partial<EstiloDaGestao> = {}): EstiloDaGestao {
  return {
    id: id(final),
    nome,
    base: 'escuro',
    cor: '#11703A',
    tokens: MARCA_PADRAO_NEUTRA.temas.escuro,
    marca_no_destaque: '#688BEB',
    ativo: true,
    sinal_parecido: null,
    ...resto,
  }
}

const COPA = estilo(1, 'Copa')
const FESTA = estilo(2, 'Festa', { base: 'claro' })
const ANTIGO = estilo(3, 'Antigo', { ativo: false })

const caminhoDaPrevia = (base: string, cor: string) =>
  `GET /marca/estilos/previa/?base=${base}&cor=%23${cor}`
const previa = (primaria: string, resto: object = {}) => ({
  tokens: { ...MARCA_PADRAO_NEUTRA.temas.escuro, '--marca-primaria': primaria },
  marca_no_destaque: '#A78BFA',
  cor_ajustada: null,
  sinal_parecido: null,
  ...resto,
})
const PREVIA_INICIAL = { [caminhoDaPrevia('escuro', '6D28D9')]: previa('#8B5CF6') }

/** A tela de quem administra, com os estilos dados na lista e, os ativos, na leitura pública. */
function comEstilos(lista: EstiloDaGestao[], rotas: Record<string, unknown> = {}) {
  const guardados = [...lista]
  const chamadas = simularApi({
    ...COMO_ADMIN,
    'GET /marca/': () => ({ ...MARCA_PADRAO_NEUTRA, estilos: guardados.filter((e) => e.ativo) }),
    'GET /marca/estilos/': () => [...guardados],
    ...PREVIA_INICIAL,
    ...rotas,
  })
  /** O que a API passa a ter gravado. */
  const gravar = (novo: EstiloDaGestao) => {
    const indice = guardados.findIndex((e) => e.id === novo.id)
    if (indice >= 0) guardados[indice] = novo
    else guardados.push(novo)
    return novo
  }
  return { chamadas, gravar }
}

const enviados = (chamadas: { metodo: string }[]) => chamadas.filter((c) => c.metodo !== 'GET')
const linha = (nome: string) => within(screen.getByRole('listitem', { name: nome }))
const quadro = () => screen.findByRole('img', { name: /^Prévia do Início/ })

async function trocarCor(user: ReturnType<typeof userEvent.setup>, cor: string) {
  await user.clear(screen.getByLabelText('Cor principal'))
  await user.type(screen.getByLabelText('Cor principal'), cor)
}

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.removeItem('cm_tema')
  document.documentElement.removeAttribute('data-tema')
  document.documentElement.removeAttribute('style')
})

describe('quem chega à gestão dos estilos', () => {
  it('abre a partir da Personalização', async () => {
    comEstilos([], { 'GET /marca/historico/?limite=20': { itens: [], tem_mais: false } })
    abrir('/admin/marca')
    await userEvent.click(await screen.findByRole('link', { name: 'Abrir os estilos do clube' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Estilos do clube' })).toBeInTheDocument()
    const menu = within(screen.getByRole('navigation', { name: 'Personalização' }))
    expect(menu.getByRole('link', { name: 'Personalização' })).toHaveClass('ativo')
  })

  it.each([
    ['sem a permissão, volta ao Início e nada é pedido', [], 'Cargo: Diretor', 0],
    ['com a permissão, entra', [{ codigo: 'marca.gerenciar', nome: 'x', origens: [] }], 'Novo estilo', 1],
  ])('%s', async (_, permissoes, texto, pedidos) => {
    const chamadas = simularApi({
      'GET /acesso/sessao/': { usuario: { ...DIRETOR, tem_cargo: true } },
      'GET /permissoes/minhas/': {
        cargo: { id: 'c-1', nome: 'Diretor', ativo: true },
        setores: [],
        permissoes,
      },
      'GET /notificacoes/resumo/': { nao_lidas: 0, mais_recente_id: null },
      'GET /marca/': MARCA_PADRAO_NEUTRA,
      'GET /marca/estilos/': [],
      ...PREVIA_INICIAL,
      ...SEM_GOOGLE,
    })
    abrir('/admin/marca/estilos')
    expect(await screen.findByText(texto)).toBeInTheDocument()
    expect(chamadas.filter((c) => c.caminho === '/marca/estilos/')).toHaveLength(pedidos)
  })

  it('a lista que não carregou diz que falhou e deixa tentar de novo', async () => {
    let falha = true
    comEstilos([], { 'GET /marca/estilos/': () => (falha ? erro(503, 'INDISPONIVEL') : [COPA]) })
    abrir('/admin/marca/estilos')
    const tentar = await screen.findByRole('button', { name: 'Tentar de novo' })
    expect(screen.queryByLabelText('Nome')).not.toBeInTheDocument()
    falha = false
    await userEvent.click(tentar)
    expect(await screen.findByRole('listitem', { name: 'Copa' })).toBeInTheDocument()
  })
})

describe('criar um estilo', () => {
  it('salva com a chave de envio, sem trocar a aparência de quem criou, e entra no seletor', async () => {
    const { chamadas, gravar } = comEstilos([COPA], {
      [caminhoDaPrevia('claro', '0369A1')]: previa('#0369A1'),
      'POST /marca/estilos/': () => [201, gravar(estilo(4, 'Verão', { base: 'claro', cor: '#0369A1' }))],
    })
    const user = userEvent.setup()
    abrir('/admin/marca/estilos')
    expect(await screen.findByText(/1 de 2 em uso/)).toBeInTheDocument()
    expect(screen.getByLabelText('Nome')).toHaveAccessibleDescription(
      'Até 24 letras. Este nome pode ser visto por quem não é do clube. Não use nome de pessoa.',
    )
    await user.type(screen.getByLabelText('Nome'), 'Verão')
    const claro = within(screen.getByRole('group', { name: 'Fundo' })).getByRole('button', { name: 'Claro' })
    await user.click(claro)
    expect(claro).toHaveAttribute('aria-pressed', 'true')
    await trocarCor(user, '#0369a1')
    await user.click(screen.getByRole('button', { name: 'Salvar estilo' }))

    expect(await screen.findByRole('listitem', { name: 'Verão' })).toBeInTheDocument()
    const [envio, ...outros] = enviados(chamadas)
    expect(outros).toEqual([])
    expect(envio).toMatchObject({
      caminho: '/marca/estilos/',
      corpo: { nome: 'Verão', base: 'claro', cor: '#0369A1' },
      cabecalhos: { 'Idempotency-Key': expect.any(String) },
    })
    expect(screen.getByRole('status')).toHaveTextContent('"Verão" salvo. Quem quiser já pode escolher.')
    // O formulário saiu com as duas vagas em uso: o foco vai para o estilo novo, e não se perde.
    await waitFor(() => expect(screen.getByRole('button', { name: 'Editar Verão' })).toHaveFocus())
    const seletor = await screen.findByRole('button', { name: /^Verão Estilo do clube/ })
    expect(seletor).toHaveAttribute('aria-pressed', 'false')
    expect(document.documentElement.dataset.tema).toBe('claro')
    expect(localStorage.getItem('cm_tema')).toBeNull()
  })

  it('com dois ativos, o formulário não abre e a tela diz o que fazer', async () => {
    const { chamadas } = comEstilos([COPA, FESTA, ANTIGO])
    abrir('/admin/marca/estilos')
    expect(
      await screen.findByText('Já há dois estilos em uso. Desative um para criar ou reativar outro.'),
    ).toBeInTheDocument()
    expect(screen.getByText(/2 de 2 em uso/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Salvar estilo' })).not.toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /^Prévia do Início/ })).not.toBeInTheDocument()
    expect(chamadas.filter((c) => c.caminho.includes('previa'))).toEqual([])
  })

  it('a vaga tomada por outra pessoa recusa, relê a lista e não perde o que foi digitado', async () => {
    const { gravar } = comEstilos([COPA], {
      'POST /marca/estilos/': () => {
        gravar(FESTA)
        return erro(409, 'LIMITE_DE_ESTILOS_ATIVOS', 'Já há dois estilos em uso.')
      },
      [`POST /marca/estilos/${id(2)}/desativar/`]: () => gravar({ ...FESTA, ativo: false }),
    })
    const user = userEvent.setup()
    abrir('/admin/marca/estilos')
    await user.type(await screen.findByLabelText('Nome'), 'Verão')
    await user.click(screen.getByRole('button', { name: 'Salvar estilo' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Já há dois estilos em uso.')
    await user.click(await screen.findByRole('button', { name: 'Desativar Festa' }))
    await confirmarNoDialogo(user, 'Desativar')
    expect(await screen.findByLabelText('Nome')).toHaveValue('Verão')
  })

  it('a recusa da API aparece no campo dela', async () => {
    comEstilos([], {
      'POST /marca/estilos/': erro(400, 'VALIDATION_ERROR', 'x', {
        nome: ['Este é o nome de um tema do sistema. Escolha outro.'],
        cor: ['Use o formato #RRGGBB.'],
      }),
    })
    const user = userEvent.setup()
    abrir('/admin/marca/estilos')
    await user.type(await screen.findByLabelText('Nome'), 'Claro')
    await user.click(screen.getByRole('button', { name: 'Salvar estilo' }))
    await waitFor(() => expect(screen.getByLabelText('Nome')).toBeInvalid())
    expect(screen.getByLabelText('Nome')).toHaveAccessibleDescription(/nome de um tema do sistema/)
    expect(screen.getByLabelText('Cor principal')).toBeInvalid()
    expect(screen.getByLabelText('Cor principal')).toHaveAccessibleDescription(/#RRGGBB/)
  })

  it('o nome em uso é recusado com a saída', async () => {
    comEstilos([COPA], {
      'POST /marca/estilos/': erro(
        409,
        'NOME_DE_ESTILO_EM_USO',
        'Já existe um estilo em uso com este nome. Escolha outro.',
      ),
    })
    const user = userEvent.setup()
    abrir('/admin/marca/estilos')
    await user.type(await screen.findByLabelText('Nome'), 'Copa')
    await user.click(screen.getByRole('button', { name: 'Salvar estilo' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Já existe um estilo em uso com este nome. Escolha outro.',
    )
    expect(screen.getByLabelText('Nome')).toHaveValue('Copa')
  })
})

describe('a prévia', () => {
  it('mostra o Início nas cores calculadas, sem mudar o resto da tela', async () => {
    comEstilos([])
    abrir('/admin/marca/estilos')
    const previaDaTela = await quadro()
    expect(previaDaTela.style.getPropertyValue('--marca-primaria')).toBe('#8B5CF6')
    expect(previaDaTela.style.getPropertyValue('--marca-no-destaque')).toBe('#A78BFA')
    expect(document.documentElement.style.getPropertyValue('--marca-primaria')).toBe('#1D4ED8')
    expect(document.documentElement.dataset.tema).toBe('claro')
    expect(previaDaTela).toHaveTextContent('Saldo livre hoje')
    // É uma figura: nada nela recebe o foco.
    expect(previaDaTela.querySelectorAll('a, button, input, [tabindex]')).toHaveLength(0)
  })

  it('espera a pausa na digitação e não pede cor incompleta', async () => {
    const { chamadas } = comEstilos([], { [caminhoDaPrevia('escuro', '0369A1')]: previa('#0487CE') })
    const user = userEvent.setup()
    abrir('/admin/marca/estilos')
    await quadro()
    await trocarCor(user, '#0369A')
    expect(await screen.findByText(/última cor completa/)).toBeInTheDocument()
    await user.type(screen.getByLabelText('Cor principal'), '1')
    await waitFor(async () =>
      expect((await quadro()).style.getPropertyValue('--marca-primaria')).toBe('#0487CE'),
    )
    expect(screen.queryByText(/última cor completa/)).not.toBeInTheDocument()
    expect(chamadas.filter((c) => c.caminho.includes('previa'))).toHaveLength(2)
  })

  it('descarta a resposta que chega depois da de uma cor mais nova', async () => {
    const presas: (() => void)[] = []
    comEstilos([], {
      [caminhoDaPrevia('claro', '6D28D9')]: previa('#111111'),
      [caminhoDaPrevia('escuro', '6D28D9')]: previa('#222222'),
    })
    const responder = globalThis.fetch
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
      const resposta = await responder(url, init)
      if (url.includes('base=claro')) await new Promise<void>((soltar) => presas.push(soltar))
      return resposta
    })
    const user = userEvent.setup()
    abrir('/admin/marca/estilos')
    await quadro()
    const fundo = within(screen.getByRole('group', { name: 'Fundo' }))
    await user.click(fundo.getByRole('button', { name: 'Claro' }))
    await waitFor(() => expect(presas).toHaveLength(1))
    await user.click(fundo.getByRole('button', { name: 'Escuro' }))
    await waitFor(async () => expect(await quadro()).not.toHaveAttribute('aria-busy', 'true'))
    presas[0]()
    await new Promise((passar) => setTimeout(passar, 50))
    expect((await quadro()).style.getPropertyValue('--marca-primaria')).toBe('#222222')
  })

  it.each([
    ['ERRO', 'atrasado'],
    ['AVISO', 'a vencer'],
    ['OK', 'pago'],
  ])('a cor parecida com %s avisa e deixa salvar', async (sinal, situacao) => {
    const { chamadas, gravar } = comEstilos([], {
      [caminhoDaPrevia('escuro', '6D28D9')]: previa('#F87171', {
        sinal_parecido: sinal,
        cor_ajustada: '#F87171',
      }),
      'POST /marca/estilos/': () => [201, gravar(estilo(4, 'Verão'))],
    })
    const user = userEvent.setup()
    abrir('/admin/marca/estilos')
    const aviso = await screen.findByText(
      `Esta cor é parecida com a de "${situacao}". Você pode usar, mas ela pode confundir.`,
    )
    expect(aviso.closest('[aria-live="polite"]')).not.toBeNull()
    expect(
      screen.getByText('Para dar leitura, os textos usam um tom ajustado desta cor.'),
    ).toBeInTheDocument()
    await user.type(screen.getByLabelText('Nome'), 'Verão')
    await user.click(screen.getByRole('button', { name: 'Salvar estilo' }))
    expect(await screen.findByRole('listitem', { name: 'Verão' })).toBeInTheDocument()
    expect(enviados(chamadas)).toHaveLength(1)
  })

  it('a que não veio diz que falhou, deixa tentar de novo e não impede salvar', async () => {
    let falha = true
    comEstilos([], {
      [caminhoDaPrevia('escuro', '6D28D9')]: () =>
        falha ? erro(503, 'INDISPONIVEL') : previa('#8B5CF6', { sinal_parecido: 'OK' }),
    })
    abrir('/admin/marca/estilos')
    const tentar = await screen.findByRole('button', { name: 'Tentar de novo' })
    expect(screen.getByRole('button', { name: 'Salvar estilo' })).toBeEnabled()
    falha = false
    await userEvent.click(tentar)
    expect(await quadro()).toBeInTheDocument()
    expect(screen.getByText(/parecida com a de "pago"/)).toBeInTheDocument()
  })
})

describe('editar, desativar e reativar', () => {
  it('edita também o desativado, com as duas vagas em uso, pelo teclado', async () => {
    const novo = { ...ANTIGO, nome: 'Retrô' }
    const { chamadas, gravar } = comEstilos([COPA, FESTA, ANTIGO], {
      [caminhoDaPrevia('escuro', '11703A')]: previa('#22C55E'),
      [`POST /marca/estilos/${id(3)}/editar/`]: () => gravar(novo),
    })
    const user = userEvent.setup()
    abrir('/admin/marca/estilos')
    ;(await screen.findByRole('button', { name: 'Editar Antigo' })).focus()
    await user.keyboard('{Enter}')
    const nome = await screen.findByLabelText('Nome')
    expect(nome).toHaveFocus()
    expect(nome).toHaveValue('Antigo')
    expect(linha('Antigo').getByText('Em edição')).toBeInTheDocument()
    await user.clear(nome)
    await user.type(nome, 'Retrô{Enter}')
    expect(await screen.findByRole('listitem', { name: 'Retrô' })).toBeInTheDocument()
    expect(enviados(chamadas)).toMatchObject([{ corpo: { nome: 'Retrô', base: 'escuro', cor: '#11703A' } }])
    expect(linha('Retrô').getByText('Desativado')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Editar Retrô' })).toHaveFocus())
  })

  it('cancelar com algo digitado pergunta antes de descartar', async () => {
    comEstilos([COPA, FESTA], { [caminhoDaPrevia('escuro', '11703A')]: previa('#22C55E') })
    const user = userEvent.setup()
    abrir('/admin/marca/estilos')
    await user.click(await screen.findByRole('button', { name: 'Editar Copa' }))
    await user.type(screen.getByLabelText('Nome'), ' 2')
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    await confirmarNoDialogo(user, 'Descartar')
    expect(screen.queryByLabelText('Nome')).not.toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Editar Copa' })).toHaveFocus())
  })

  it('desativar explica o efeito e só envia depois da confirmação', async () => {
    const { chamadas, gravar } = comEstilos([COPA], {
      [`POST /marca/estilos/${id(1)}/desativar/`]: () => gravar({ ...COPA, ativo: false }),
    })
    const user = userEvent.setup()
    abrir('/admin/marca/estilos')
    await user.click(await screen.findByRole('button', { name: 'Desativar Copa' }))
    expect(screen.getByRole('dialog')).toHaveTextContent(
      'Desativar "Copa"? Quem usa este estilo volta para o tema Escuro. Você pode reativar depois.',
    )
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancelar' }))
    expect(enviados(chamadas)).toEqual([])

    await user.click(screen.getByRole('button', { name: 'Desativar Copa' }))
    await confirmarNoDialogo(user, 'Desativar')
    expect(await screen.findByRole('status')).toHaveTextContent('"Copa" foi desativado.')
    expect(linha('Copa').getByText('Desativado')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Editar Copa' })).toHaveFocus())
    await waitFor(() =>
      expect(screen.queryByRole('group', { name: 'Estilos do clube' })).not.toBeInTheDocument(),
    )
  })

  it('quem desativa o estilo que usa recebe um aviso só, e reativar não o devolve sozinho', async () => {
    localStorage.setItem('cm_tema', `estilo:${id(1)}:escuro`)
    const { gravar } = comEstilos([COPA], {
      [`POST /marca/estilos/${id(1)}/desativar/`]: () => gravar({ ...COPA, ativo: false }),
      [`POST /marca/estilos/${id(1)}/reativar/`]: () => gravar(COPA),
    })
    const user = userEvent.setup()
    abrir('/admin/marca/estilos')
    await user.click(await screen.findByRole('button', { name: 'Desativar Copa' }))
    await confirmarNoDialogo(user, 'Desativar')
    expect(await screen.findByText(/O estilo que você usava foi desativado/)).toBeInTheDocument()
    expect(screen.queryByText('"Copa" foi desativado.')).not.toBeInTheDocument()
    expect(localStorage.getItem('cm_tema')).toBe('escuro')

    await user.click(screen.getByRole('button', { name: 'Reativar Copa' }))
    expect(await screen.findByRole('button', { name: /^Copa Estilo do clube/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    expect(localStorage.getItem('cm_tema')).toBe('escuro')
  })

  it.each([
    ['sem vaga', 'LIMITE_DE_ESTILOS_ATIVOS', 'Já há dois estilos em uso. Desative um para reativar outro.'],
    ['com o nome em uso', 'NOME_DE_ESTILO_EM_USO', 'Já existe um estilo em uso com este nome.'],
  ])('reativar %s não muda nada e diz o que fazer', async (_, codigo, texto) => {
    comEstilos([COPA, ANTIGO], {
      [`POST /marca/estilos/${id(3)}/reativar/`]: erro(409, codigo, texto),
    })
    abrir('/admin/marca/estilos')
    await userEvent.click(await screen.findByRole('button', { name: 'Reativar Antigo' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(texto)
    expect(linha('Antigo').getByText('Desativado')).toBeInTheDocument()
  })

  it('o nome com marcação aparece como texto', async () => {
    comEstilos([estilo(1, '<img src=x>')])
    abrir('/admin/marca/estilos')
    const item = await screen.findByRole('listitem', { name: '<img src=x>' })
    expect(item).toHaveTextContent('<img src=x>')
    expect(item.querySelector('img')).toBeNull()
  })
})

describe('o histórico e a restauração da marca', () => {
  const registro = (acao: string, dados: object) => ({
    id: acao,
    ator_id: 'u-0',
    acao,
    item_tipo: 'marca.estilo',
    item_id: id(1),
    justificativa: '',
    dados,
    criado_em: '2026-11-27T12:00:00-03:00',
  })

  it('mostra a ação, o nome do estilo e o que mudou', async () => {
    comEstilos([], {
      'GET /marca/historico/?limite=20': {
        itens: [
          registro('ESTILO_CRIADO', { nome: 'Copa', base: 'claro', cor: '#0369A1' }),
          registro('ESTILO_ALTERADO', {
            nome: 'Copa 2027',
            base: 'escuro',
            cor: '#0369A1',
            nome_anterior: 'Copa',
            base_anterior: 'claro',
            cor_anterior: '#0369A1',
          }),
          registro('ESTILO_DESATIVADO', { nome: 'Copa 2027' }),
          registro('ESTILO_REATIVADO', { nome: 'Copa 2027' }),
        ],
        tem_mais: false,
      },
    })
    abrir('/admin/marca')
    const tabela = within(await screen.findByRole('table', { name: 'Histórico da marca' }))
    const acoes = tabela.getAllByRole('row').slice(1).map((l) => l.querySelector('td')?.textContent)
    expect(acoes).toEqual([
      'Estilo criado: Copa',
      'Estilo alterado: Copa 2027Nome: de Copa para Copa 2027. Fundo: de claro para escuro.',
      'Estilo desativado: Copa 2027',
      'Estilo reativado: Copa 2027',
    ])
  })

  it('diz quem fez, e "Sistema" quando não foi uma pessoa', async () => {
    comEstilos([], {
      'GET /marca/historico/?limite=20': {
        itens: [
          { ...registro('ESTILO_CRIADO', { nome: 'Copa' }), ator: { id: 'u-0', nome: 'Ana Admin' } },
          { ...registro('ESTILO_DESATIVADO', { nome: 'Copa' }), ator_id: null, ator: null },
        ],
        tem_mais: false,
      },
    })
    abrir('/admin/marca')
    const tabela = within(await screen.findByRole('table', { name: 'Histórico da marca' }))
    expect(tabela.getByRole('columnheader', { name: 'Quem' })).toBeInTheDocument()
    const [criado, desativado] = tabela.getAllByRole('row').slice(1)
    expect(within(criado).getByText('Ana Admin')).toHaveAttribute('data-label', 'Quem')
    expect(within(desativado).getByText('Sistema')).toHaveAttribute('data-label', 'Quem')
  })

  it('restaurar o padrão diz que os estilos não mudam', async () => {
    comEstilos([], { 'GET /marca/historico/?limite=20': { itens: [], tem_mais: false } })
    abrir('/admin/marca')
    await userEvent.click(await screen.findByRole('button', { name: 'Restaurar padrão' }))
    expect(screen.getByRole('dialog')).toHaveTextContent('Os estilos do clube não mudam.')
  })
})
