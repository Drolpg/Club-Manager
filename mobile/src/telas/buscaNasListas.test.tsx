// A busca nas listas (RF-172): sempre à vista, feita pela API e somada aos filtros.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { AccessibilityInfo } from 'react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import {
  abrirAprovacoes,
  apiDasAprovacoes,
  DETALHE,
  detalhe,
  HISTORICO,
  ID_DA_SOLICITACAO,
  itemDaLista,
} from '@/test/aprovacoesFalsas'
import { armazenamentoSeguroFalso, guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { apiDoFeed, comunicadoDaLista, comunicadoFixado } from '@/test/comunicadosFalsos'
import { entradaFalsa, rotasDeEntradas } from '@/test/entradasERecorrenciasFalso'
import { apiDeEventos, eventoDaLista } from '@/test/eventosFalsos'
import { apiFinanceiroFalsa, itemDeCobranca, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'
import { lancamentoFalso, rotasDeSaidas, saidaFalsa } from '@/test/saidasELancamentosFalso'
import { abrirMais, apiDaAdministracao, usuarioDoAdmin } from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@/test/redeFalsa').netInfoFalso)

let anunciar: jest.SpyInstance

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirRede(true)
  guardado.set('cm.token', 'cma_guardado')
  anunciar = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockClear()
})

afterEach(() => {
  jest.restoreAllMocks()
  definirRede(true)
})

const buscaDe = (pedido: Request) => new URL(pedido.url).searchParams.get('busca')

/** Os parâmetros de cada consulta à lista, na ordem em que foram feitas. */
const consultas = (caminho: string) =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.map(([pedido]) => new URL((pedido as Request).url))
    .filter((url) => url.pathname === caminho)
    .map((url) => url.searchParams)

const buscas = (caminho: string) => consultas(caminho).map((parametros) => parametros.get('busca'))

const pausa = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)))

const abrirAba = async (nome: string) => fireEvent.press(await screen.findByRole('tab', { name: nome }))

async function abrirFinanceiro(opcao: string, rotas: Record<string, Responder>) {
  const acoes = ['ver_cobrancas', 'ver_entradas', 'ver_saidas', 'ver_lancamentos']
  await abrirApp(
    apiFinanceiroFalsa(
      rotasBaseFinanceiro({
        ...rotasDeEntradas(),
        ...rotasDeSaidas(),
        'GET /api/v1/financeiro/acoes/': () => json(200, { acoes }),
        'GET /api/v1/financeiro/pessoas/': () => json(200, []),
        ...rotas,
      }),
    ),
  )
  await abrirAba('Financeiro')
  await abrirAba(opcao)
}

interface Lista {
  nome: string
  caminho: string
  rotulo: string
  /** A resposta da API com estes textos, no campo em que ela procura. */
  pagina: (textos: string[]) => unknown
  abrir: (rotas: Record<string, Responder>) => Promise<unknown>
}

const id = (posicao: number) => `0190f000-0000-7000-8000-0000000000e${posicao}`
const paginada = (item: (texto: string, posicao: number) => unknown) => (textos: string[]) => ({
  itens: textos.map(item),
  tem_mais: false,
})

const SOLICITACOES: Lista = {
  nome: 'Solicitações',
  caminho: '/api/v1/aprovacoes/solicitacoes/',
  rotulo: 'Buscar por resumo',
  pagina: paginada((resumo, posicao) => itemDaLista({ id: id(posicao), resumo })),
  abrir: async (rotas) => {
    await abrirAprovacoes(apiDasAprovacoes(rotas))
    await abrirAba('Todas')
  },
}

const LISTAS: Lista[] = [
  SOLICITACOES,
  {
    nome: 'Lançamentos',
    caminho: '/api/v1/financeiro/lancamentos/',
    rotulo: 'Buscar por descrição, pessoa, setor ou origem',
    pagina: paginada((descricao, posicao) => lancamentoFalso({ id: id(posicao), descricao })),
    abrir: (rotas) => abrirFinanceiro('Lançamentos', rotas),
  },
  {
    nome: 'Cobranças da gestão',
    caminho: '/api/v1/financeiro/cobrancas/',
    rotulo: 'Buscar por descrição',
    pagina: paginada((descricao, posicao) => itemDeCobranca({ id: id(posicao), descricao })),
    abrir: (rotas) => abrirFinanceiro('Gestão', rotas),
  },
  {
    nome: 'Saídas',
    caminho: '/api/v1/financeiro/saidas/',
    rotulo: 'Buscar por descrição',
    pagina: paginada((descricao, posicao) => saidaFalsa({ id: id(posicao), descricao })),
    abrir: (rotas) => abrirFinanceiro('Saídas', rotas),
  },
  {
    nome: 'Entradas',
    caminho: '/api/v1/financeiro/entradas/',
    rotulo: 'Buscar por origem',
    pagina: paginada((origem, posicao) => entradaFalsa({ id: id(posicao), origem })),
    abrir: (rotas) => abrirFinanceiro('Entradas', rotas),
  },
  {
    nome: 'Todos os eventos',
    caminho: '/api/v1/eventos/',
    rotulo: 'Buscar por título ou local',
    pagina: paginada((titulo, posicao) => eventoDaLista({ id: id(posicao), titulo })),
    abrir: async (rotas) => {
      await abrirApp(apiDeEventos(['ver_eventos'], rotas))
      await fireEvent.press(await screen.findByRole('button', { name: 'Eventos' }))
      await abrirAba('Todos os eventos')
    },
  },
  {
    nome: 'Usuários',
    caminho: '/api/v1/acesso/usuarios/',
    rotulo: 'Buscar por nome, usuário ou e-mail',
    pagina: (textos) =>
      textos.map((nome, posicao) => usuarioDoAdmin(posicao + 1, { nome, nome_de_usuario: `u${posicao}` })),
    abrir: async (rotas) => {
      await abrirMais(apiDaAdministracao(['gerenciar_usuarios'], rotas))
      await fireEvent.press(await screen.findByTestId('mais-usuarios'))
    },
  },
  {
    nome: 'Feed',
    caminho: '/api/v1/comunicacao/comunicados/',
    rotulo: 'Buscar por título ou texto',
    pagina: (textos) => ({
      fixados: [],
      itens: textos.map((titulo, posicao) => comunicadoDaLista({ id: id(posicao), titulo })),
      tem_mais: false,
    }),
    abrir: async (rotas) => {
      await abrirApp(apiDoFeed(['ver_feed'], rotas))
      await fireEvent.press(await screen.findByRole('button', { name: 'Feed' }))
    },
  },
]

const TEXTOS_DA_API = ['Bolas de treino', 'Rede do gol']

/** Abre a lista com uma API que procura, e devolve o campo da busca. */
async function abrir(lista: Lista, responder?: Responder) {
  const daApi: Responder = (pedido) => {
    const busca = buscaDe(pedido)
    return json(200, lista.pagina(TEXTOS_DA_API.filter((texto) => !busca || texto.includes(busca))))
  }
  await lista.abrir({ [`GET ${lista.caminho}`]: responder ?? daApi })
  return screen.findByLabelText(lista.rotulo)
}

const digitar = (rotulo: string, texto: string) =>
  fireEvent.changeText(screen.getByLabelText(rotulo), texto)

describe.each(LISTAS)('$nome', (lista) => {
  it('a API procura depois da pausa, e limpar a busca volta à lista inteira', async () => {
    await abrir(lista)
    await screen.findByText('Rede do gol')
    const antes = buscas(lista.caminho).length

    await digitar(lista.rotulo, 'Bo')
    await digitar(lista.rotulo, 'Bola')

    await waitFor(() => expect(screen.queryByText('Rede do gol')).toBeNull())
    expect(await screen.findByText('Bolas de treino')).toBeOnTheScreen()
    expect(buscas(lista.caminho).slice(antes)).toEqual(['Bola'])
    expect(consultas(lista.caminho).at(-1)?.has('antes')).toBe(false)
    expect(screen.getByText('1 resultado para “Bola”.')).toBeOnTheScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Limpar busca' }))

    expect(await screen.findByText('Rede do gol')).toBeOnTheScreen()
    expect(screen.getByLabelText(lista.rotulo)).toHaveDisplayValue('')
    expect(screen.queryByText(/resultado/)).toBeNull()
  })

  it('sem resultado, diz o que foi procurado e mantém o campo', async () => {
    await abrir(lista)
    await screen.findByText('Rede do gol')

    await digitar(lista.rotulo, 'Trave')

    expect(await screen.findByText('Nada encontrado para “Trave”.')).toBeOnTheScreen()
    expect(screen.getByLabelText(lista.rotulo)).toHaveDisplayValue('Trave')
  })

  it('o texto da busca não conta como filtro, mas "Limpar filtros" o apaga', async () => {
    await abrir(lista)
    await screen.findByText('Rede do gol')

    await digitar(lista.rotulo, 'Bola')
    await screen.findByText('1 resultado para “Bola”.')

    await fireEvent.press(screen.getByRole('button', { name: 'Filtros' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Limpar filtros' }))
    expect(await screen.findByText('Rede do gol')).toBeOnTheScreen()
    expect(screen.getByLabelText(lista.rotulo)).toHaveDisplayValue('')
  })
})

it('em Entradas, o total do alto acompanha a busca', async () => {
  const RESUMO = '/api/v1/financeiro/entradas/resumo/'
  await abrirFinanceiro('Entradas', {})
  await digitar('Buscar por origem', 'Bola')

  await waitFor(() => expect(buscas(RESUMO).at(-1)).toBe('Bola'))

  await digitar('Buscar por origem', '')
  await waitFor(() => expect(buscas(RESUMO).at(-1)).toBeNull())
})

describe('em qualquer lista', () => {
  const { caminho, rotulo, pagina } = SOLICITACOES

  it('com uma letra só, ou só espaços, não consulta nem mostra erro', async () => {
    await abrir(SOLICITACOES)
    await screen.findByText('Rede do gol')
    const antes = buscas(caminho).length

    await digitar(rotulo, 'B')
    await pausa(600)
    await digitar(rotulo, ' B  ')
    await pausa(600)

    expect(buscas(caminho)).toHaveLength(antes)
    expect(screen.getByText('Rede do gol')).toBeOnTheScreen()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('os espaços das pontas não vão, e o campo não passa do tamanho que a API aceita', async () => {
    const campo = await abrir(SOLICITACOES)
    expect(campo).toHaveProp('maxLength', 100)

    await digitar(rotulo, '  Bolas de ')

    await waitFor(() => expect(buscas(caminho).at(-1)).toBe('Bolas de'))
    expect(screen.getByLabelText(rotulo)).toHaveDisplayValue('  Bolas de ')
  })

  it('soma-se aos filtros e à página seguinte, e "Limpar filtros" também a limpa', async () => {
    await abrir(SOLICITACOES, () => json(200, { ...(pagina(['Bolas de treino']) as object), tem_mais: true }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Filtros' }))
    await fireEvent.press(await screen.findByRole('radio', { name: 'Recusada' }))
    await digitar(rotulo, 'Bola')
    await waitFor(() => expect(buscas(caminho).at(-1)).toBe('Bola'))
    expect(consultas(caminho).at(-1)?.get('situacao')).toBe('RECUSADA')
    expect(await screen.findByText('Mais de 1 resultado para “Bola”.')).toBeOnTheScreen()

    await fireEvent.press(await screen.findByTestId('aprovacoes-carregar-mais'))
    await waitFor(() => expect(consultas(caminho).at(-1)?.get('antes')).toBe(id(0)))
    expect(buscas(caminho).at(-1)).toBe('Bola')

    await fireEvent.press(screen.getByTestId('aprovacoes-limpar-filtros'))
    await waitFor(() => expect(buscas(caminho).at(-1)).toBeNull())
    expect(consultas(caminho).at(-1)?.has('situacao')).toBe(false)
    expect(screen.getByLabelText(rotulo)).toHaveDisplayValue('')
  })

  it('a resposta atrasada de uma busca antiga não toma o lugar da nova', async () => {
    let soltar: () => void = () => undefined
    const espera = new Promise<void>((pronto) => {
      soltar = pronto
    })
    await abrir(SOLICITACOES, async (pedido) => {
      if (buscaDe(pedido) !== 'Bola') return json(200, pagina(['Rede do gol']))
      await espera
      return json(200, pagina(['Bolas de treino']))
    })
    await screen.findByText('Rede do gol')
    await digitar(rotulo, 'Bola')
    await waitFor(() => expect(buscas(caminho).at(-1)).toBe('Bola'))
    await digitar(rotulo, 'Rede')
    expect(await screen.findByText('1 resultado para “Rede”.')).toBeOnTheScreen()

    await act(async () => soltar())
    await pausa(50)

    expect(screen.getByText('Rede do gol')).toBeOnTheScreen()
    expect(screen.queryByText('Bolas de treino')).toBeNull()
  })

  it('o texto e o resultado continuam depois de abrir um item e voltar, e de trocar de opção', async () => {
    const item = itemDaLista({ id: ID_DA_SOLICITACAO, resumo: 'Bolas de treino' })
    const itens = () => json(200, { itens: [item], tem_mais: false })
    await SOLICITACOES.abrir({
      [`GET ${caminho}`]: itens,
      [DETALHE]: () => json(200, detalhe()),
      [HISTORICO]: () => json(200, []),
    })
    await screen.findByLabelText(rotulo)
    await digitar(rotulo, 'Bola')
    await screen.findByText('1 resultado para “Bola”.')

    await fireEvent.press(screen.getByText('Bolas de treino'))
    await fireEvent.press(await screen.findByTestId('solicitacao-voltar'))
    expect(await screen.findByLabelText(rotulo)).toHaveDisplayValue('Bola')
    expect(screen.getByText('1 resultado para “Bola”.')).toBeOnTheScreen()

    await abrirAba('Pendências')
    await abrirAba('Todas')
    expect(await screen.findByLabelText(rotulo)).toHaveDisplayValue('Bola')
    expect(buscas(caminho).at(-1)).toBe('Bola')
  })

  it('o leitor de tela diz o resultado, o vazio e a volta à lista inteira', async () => {
    await abrir(SOLICITACOES)
    await screen.findByText('Rede do gol')
    expect(anunciar).not.toHaveBeenCalled()

    await digitar(rotulo, 'Bola')
    await waitFor(() => expect(anunciar).toHaveBeenLastCalledWith('1 resultado para “Bola”.'))
    await digitar(rotulo, 'Trave')
    await waitFor(() => expect(anunciar).toHaveBeenLastCalledWith('Nada encontrado para “Trave”.'))
    await digitar(rotulo, '')
    await waitFor(() => expect(anunciar).toHaveBeenLastCalledWith('Busca limpa. Lista atualizada.'))
    expect(anunciar).toHaveBeenCalledTimes(3)
  })

  it('se a busca falhar, mostra o erro, mantém o texto e tenta de novo', async () => {
    let falhar = true
    await abrir(SOLICITACOES, (pedido) =>
      falhar && buscaDe(pedido)
        ? erroDaApi(500, 'INTERNAL_ERROR', 'A busca falhou.')()
        : json(200, pagina(['Bolas de treino'])),
    )
    await screen.findByText('Bolas de treino')
    await digitar(rotulo, 'Bola')
    expect(await screen.findByText('A busca falhou.')).toBeOnTheScreen()
    expect(screen.getByLabelText(rotulo)).toHaveDisplayValue('Bola')

    falhar = false
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('1 resultado para “Bola”.')).toBeOnTheScreen()
  })

  it('sem rede, avisa como as outras listas e procura quando ela volta', async () => {
    await abrir(SOLICITACOES)
    await screen.findByText('Rede do gol')
    await act(async () => definirRede(false))

    await digitar(rotulo, 'Bola')
    expect(await screen.findByText('A lista aparece quando a conexão voltar.')).toBeOnTheScreen()
    expect(buscas(caminho).at(-1)).toBeNull()

    await act(async () => definirRede(true))
    expect(await screen.findByText('1 resultado para “Bola”.')).toBeOnTheScreen()
  })

  it('uma API de antes, que ignora a busca, não quebra a tela', async () => {
    await abrir(SOLICITACOES, () => json(200, pagina(TEXTOS_DA_API)))
    await digitar(rotulo, 'Bola')

    expect(await screen.findByText('2 resultados para “Bola”.')).toBeOnTheScreen()
    expect(screen.getByText('Rede do gol')).toBeOnTheScreen()
  })

  it('o texto não vai para o log nem para o armazenamento, e o teclado não o guarda', async () => {
    const saidas = (['log', 'info', 'warn', 'error', 'debug'] as const).map((nivel) =>
      jest.spyOn(console, nivel).mockImplementation(() => undefined),
    )
    armazenamentoSeguroFalso.setItemAsync.mockClear()
    const campo = await abrir(SOLICITACOES)
    expect(campo).toHaveProp('importantForAutofill', 'no')
    expect(campo).toHaveProp('autoComplete', 'off')

    await digitar(rotulo, 'Bola')
    await screen.findByText('1 resultado para “Bola”.')

    const ditos = [...saidas, armazenamentoSeguroFalso.setItemAsync].flatMap((espiao) => espiao.mock.calls)
    expect(JSON.stringify(ditos)).not.toContain('Bola')
  })
})

it('no feed, o fixado achado conta como resultado', async () => {
  await abrirApp(
    apiDoFeed(['ver_feed'], {
      'GET /api/v1/comunicacao/comunicados/': () =>
        json(200, { fixados: [comunicadoFixado()], itens: [], tem_mais: false }),
    }),
  )
  await fireEvent.press(await screen.findByRole('button', { name: 'Feed' }))
  await screen.findByText('Aviso fixado da diretoria')

  await digitar('Buscar por título ou texto', 'Aviso')

  expect(await screen.findByText('1 resultado para “Aviso”.')).toBeOnTheScreen()
  expect(screen.queryByText(/Nada encontrado/)).toBeNull()
})
