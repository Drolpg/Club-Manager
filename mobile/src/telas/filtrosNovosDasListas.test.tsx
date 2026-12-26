// Os filtros que faltavam: situação em Usuários, tipo no Feed e "Só não lidas" em Avisos.
import { fireEvent, screen, waitFor } from '@testing-library/react-native'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { apiDasAprovacoes, consultasDe } from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { caixaFalsa, notificacao } from '@/test/caixaFalsa'
import { apiDoFeed, comunicadoDaLista } from '@/test/comunicadosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { abrirMais, apiDaAdministracao, idDoUsuario, usuarioDoAdmin, USUARIOS } from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const parametro = (pedido: Request, nome: string) => new URL(pedido.url).searchParams.get(nome)

describe('situação em Usuários', () => {
  const DIEGO = usuarioDoAdmin(1)
  const EVA = usuarioDoAdmin(2, { nome: 'Eva Souza', situacao: 'INATIVO' })

  async function abrir() {
    const api = apiDaAdministracao(['gerenciar_usuarios'], {
      [USUARIOS]: (pedido) => {
        const situacao = parametro(pedido, 'situacao')
        return json(200, [DIEGO, EVA].filter((usuario) => !situacao || usuario.situacao === situacao))
      },
    })
    await abrirMais(api)
    await fireEvent.press(await screen.findByTestId('mais-usuarios'))
    await screen.findByText('Eva Souza')
    await fireEvent.press(screen.getByRole('button', { name: 'Filtros' }))
    return api
  }

  it('a API recorta, e "Limpar filtros" volta a todos', async () => {
    await abrir()
    await fireEvent.press(await screen.findByRole('radio', { name: 'Inativo' }))

    await waitFor(() => expect(screen.queryByText('Diego Lima')).toBeNull())
    expect(await screen.findByText('Eva Souza')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Filtros (1)' })).toBeOnTheScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Limpar filtros' }))
    expect(await screen.findByText('Diego Lima')).toBeOnTheScreen()
  })

  it('sem ninguém na situação, diz isso', async () => {
    await abrir()
    await fireEvent.press(await screen.findByRole('radio', { name: 'Aguardando verificação' }))
    expect(await screen.findByText('Nenhum usuário encontrado.')).toBeOnTheScreen()
  })

  it('o usuário abre e volta com o filtro ligado', async () => {
    await abrir()
    await fireEvent.press(await screen.findByRole('radio', { name: 'Inativo' }))
    await waitFor(() => expect(screen.queryByText('Diego Lima')).toBeNull())
    await fireEvent.press(await screen.findByTestId(`usuario-${idDoUsuario(2)}`))
    expect(await screen.findByRole('header', { name: 'Eva Souza' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByTestId('usuario-voltar'))

    expect(await screen.findByRole('button', { name: 'Filtros (1)' })).toBeOnTheScreen()
    expect(screen.queryByText('Diego Lima')).toBeNull()
  })
})

describe('tipo no Feed', () => {
  const ID_DA_PAUTA = '0b9e4f2a-0000-4000-8000-0000000000a9'

  it('a API recorta entre comunicados e pautas', async () => {
    const itens = [
      comunicadoDaLista({ titulo: 'Assembleia' }),
      comunicadoDaLista({ id: ID_DA_PAUTA, titulo: 'Ordem do dia', tipo: 'PAUTA' }),
    ]
    await abrirApp(
      apiDoFeed(['ver_feed'], {
        'GET /api/v1/comunicacao/comunicados/': (pedido) => {
          const tipo = parametro(pedido, 'tipo')
          const achados = itens.filter((item) => !tipo || item.tipo === tipo)
          return json(200, { fixados: [], itens: achados, tem_mais: false })
        },
      }),
    )
    await fireEvent.press(await screen.findByRole('button', { name: 'Feed' }))
    await screen.findByText('Assembleia')

    await fireEvent.press(screen.getByRole('button', { name: 'Filtros' }))
    await fireEvent.press(await screen.findByRole('radio', { name: 'Pauta' }))

    await waitFor(() => expect(screen.queryByText('Assembleia')).toBeNull())
    expect(await screen.findByText('Ordem do dia')).toBeOnTheScreen()
  })

  it('sem nenhum do tipo, não diz que o feed está vazio', async () => {
    await abrirApp(apiDoFeed())
    await fireEvent.press(await screen.findByRole('button', { name: 'Feed' }))
    await screen.findByText('Nenhum comunicado publicado ainda.')
    await fireEvent.press(screen.getByRole('button', { name: 'Filtros' }))
    await fireEvent.press(await screen.findByRole('radio', { name: 'Pauta' }))
    expect(await screen.findByText('Nenhum comunicado encontrado.')).toBeOnTheScreen()
  })
})

describe('"Só não lidas" em Avisos', () => {
  const CAMINHO = '/api/v1/notificacoes/'

  async function abrir(apiDeAntes = false) {
    const caixa = caixaFalsa([
      notificacao({ titulo: 'Aviso novo' }),
      notificacao({ titulo: 'Aviso lido', lida_em: '2026-11-21T10:00:00Z' }),
    ])
    const todas = caixa.rotas[`GET ${CAMINHO}`]!
    const api = apiDasAprovacoes({
      ...caixa.rotas,
      [`GET ${CAMINHO}`]: (pedido) =>
        !apiDeAntes && ['1', 'true'].includes(parametro(pedido, 'nao_lidas') ?? '')
          ? json(200, { itens: caixa.itens.filter((item) => !item.lida_em), tem_mais: false })
          : todas(pedido),
    })
    await abrirApp(api)
    await fireEvent.press(await screen.findByRole('tab', { name: /^Avisos/ }))
    await screen.findByText('Aviso lido')
    return api
  }

  const ligar = (valor: boolean) =>
    fireEvent(screen.getByRole('switch', { name: 'Só não lidas' }), 'valueChange', valor)

  it('a API recorta, e desligar volta a todas', async () => {
    const api = await abrir()
    expect(consultasDe(api, CAMINHO).at(-1)?.has('nao_lidas')).toBe(false)

    await ligar(true)
    await waitFor(() => expect(screen.queryByText('Aviso lido')).toBeNull())
    expect(await screen.findByText('Aviso novo')).toBeOnTheScreen()

    await ligar(false)
    expect(await screen.findByText('Aviso lido')).toBeOnTheScreen()
  })

  it('o aviso aberto sai da lista na volta, e sem nenhum a tela diz isso', async () => {
    await abrir()
    await ligar(true)
    await waitFor(() => expect(screen.queryByText('Aviso lido')).toBeNull())
    await fireEvent.press(await screen.findByText('Aviso novo'))
    await screen.findByRole('header', { name: 'Notificação' })
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))

    expect(await screen.findByText('Nenhuma notificação não lida.')).toBeOnTheScreen()
    expect(screen.getByRole('switch', { name: 'Só não lidas' })).toBeChecked()
  })

  it('uma API de antes, que ignora o filtro, não quebra a tela', async () => {
    await abrir(true)
    await ligar(true)
    expect(await screen.findByText('Aviso lido')).toBeOnTheScreen()
  })
})
