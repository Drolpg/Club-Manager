import { QueryClient } from '@tanstack/react-query'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  abrirCatalogo,
  apiDosCatalogos,
  categoria,
  idDoCatalogo,
  listaDe,
  rotaDaCategoria,
  rotaDasCategorias,
  rotaDeCriarCategoria,
} from '@/test/catalogosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { ACOES_DE_COMUNICACAO, ACOES_DE_EVENTOS } from '@/test/painelFalso'
import { definirRede } from '@/test/redeFalsa'
import { quantos } from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@/test/redeFalsa').netInfoFalso)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirRede(true)
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const ID = idDoCatalogo(1)
const cartao = (id: string) => within(screen.getByTestId(`categoria-${id}`))
const espiarAlerta = () => jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)

const CASOS = [
  {
    nome: 'evento',
    modulo: 'eventos',
    caminho: '/categorias-de-evento',
    titulo: 'Categorias de evento',
    novaCategoria: 'Nova categoria de evento',
    nenhuma: 'Nenhuma categoria de evento.',
    efeito: 'sai das opções para novos eventos. Eventos antigos mantêm a categoria.',
    repetida: 'Já existe uma categoria de evento com esse nome.',
    acoes: ACOES_DE_EVENTOS,
  },
  {
    nome: 'documento',
    modulo: 'comunicacao',
    caminho: '/categorias-de-documento',
    titulo: 'Categorias de documento',
    novaCategoria: 'Nova categoria de documento',
    nenhuma: 'Nenhuma categoria de documento.',
    efeito: 'sai das opções para novos documentos. Documentos antigos mantêm a categoria.',
    repetida: 'Já existe uma categoria de documento com esse nome.',
    acoes: ACOES_DE_COMUNICACAO,
  },
] as const

describe.each(CASOS)('categorias de $nome (RF-169)', (caso) => {
  const LISTA = rotaDasCategorias(caso.modulo)
  const CRIAR = rotaDeCriarCategoria(caso.modulo)
  const rota = (acao: 'editar' | 'desativar' | 'reativar') => rotaDaCategoria(caso.modulo, ID, acao)

  async function abrir(extras: Record<string, Responder> = {}) {
    const api = apiDosCatalogos(extras)
    await abrirCatalogo(api, caso.caminho, caso.titulo)
    return api
  }

  const corpoDe = (api: Awaited<ReturnType<typeof abrir>>, caminho: string) =>
    api.pedidos.find((pedido) => pedido.rota === caminho)?.corpo

  it('lista todas com nome, "Inativa" e os botões que a API traz', async () => {
    const consultas: string[] = []
    await abrir({
      [LISTA]: (pedido) => {
        consultas.push(new URL(pedido.url).search)
        return json(200, [
          categoria(1, { nome: 'Alfa' }),
          categoria(2, { nome: 'Beta', ativa: false }),
          categoria(3, { nome: 'Gama', acoes: [] }),
        ])
      },
    })
    await screen.findByText('Alfa')
    expect(consultas).toEqual(['?todas=true'])
    expect(cartao(ID).queryByText('Inativa')).toBeNull()
    expect(cartao(ID).getByRole('button', { name: 'Renomear' })).toBeOnTheScreen()
    expect(cartao(ID).getByRole('button', { name: 'Desativar' })).toBeOnTheScreen()
    expect(cartao(idDoCatalogo(2)).getByText('Inativa')).toBeOnTheScreen()
    expect(cartao(idDoCatalogo(2)).getByRole('button', { name: 'Reativar' })).toBeOnTheScreen()
    expect(cartao(idDoCatalogo(2)).queryByRole('button', { name: 'Desativar' })).toBeNull()
    expect(cartao(idDoCatalogo(3)).queryAllByRole('button')).toHaveLength(0)
  })

  it('a lista vazia é dita por extenso', async () => {
    await abrir()
    expect(await screen.findByText(caso.nenhuma)).toBeOnTheScreen()
  })

  it('criar envia o nome, esvazia o campo, atualiza e não repete o pedido', async () => {
    let responder: (resposta: Response) => void = () => undefined
    const api = await abrir({
      [CRIAR]: () => new Promise<Response>((resolver) => (responder = resolver)),
    })
    await screen.findByText(caso.nenhuma)
    expect(screen.getByRole('header', { name: caso.novaCategoria })).toBeOnTheScreen()
    expect(screen.getByLabelText('Nova categoria').props.maxLength).toBe(60)

    await fireEvent.changeText(screen.getByLabelText('Nova categoria'), 'Treino')
    const criar = screen.getByRole('button', { name: 'Criar categoria' })
    await act(async () => {
      void fireEvent.press(criar)
      void fireEvent.press(criar)
    })
    expect(screen.getByRole('button', { name: 'Criar categoria' })).toBeDisabled()
    expect(quantos(api, CRIAR)).toBe(1)
    expect(corpoDe(api, CRIAR)).toEqual({ nome: 'Treino' })

    const criada = categoria(1, { nome: 'Treino' })
    api.rotas[LISTA] = listaDe(criada)
    await act(async () => responder(json(201, criada)))
    expect(await screen.findByText('Treino')).toBeOnTheScreen()
    expect(screen.getByLabelText('Nova categoria').props.value).toBe('')
  })

  it('o nome repetido mostra a mensagem da API, sem falar em natureza', async () => {
    await abrir({ [CRIAR]: erroDaApi(409, 'CATEGORIA_JA_EXISTE', caso.repetida) })
    await screen.findByText(caso.nenhuma)
    await fireEvent.changeText(screen.getByLabelText('Nova categoria'), 'Repetida')
    await fireEvent.press(screen.getByRole('button', { name: 'Criar categoria' }))
    expect(await screen.findByText(caso.repetida)).toBeOnTheScreen()
    expect(screen.queryByText(/natureza/)).toBeNull()
    expect(screen.getByLabelText('Nova categoria').props.value).toBe('Repetida')
  })

  it('o erro do campo aparece junto do campo', async () => {
    await abrir({
      [CRIAR]: erroDaApi(400, 'VALIDATION_ERROR', 'da API', { nome: ['Informe o nome.'] }),
    })
    await screen.findByText(caso.nenhuma)
    await fireEvent.press(screen.getByRole('button', { name: 'Criar categoria' }))
    expect(await screen.findByText('Informe o nome.')).toBeOnTheScreen()
    expect(screen.getByText('Confira os campos destacados.')).toBeOnTheScreen()
  })

  it('renomear abre no próprio item; "Cancelar" fecha sem pedido e "Salvar" envia', async () => {
    const renomeada = categoria(1, { nome: 'Novo Alfa' })
    const api = await abrir({
      [LISTA]: listaDe(categoria(1, { nome: 'Alfa' })),
      [rota('editar')]: () => json(200, renomeada),
    })
    await screen.findByText('Alfa')

    await fireEvent.press(screen.getByRole('button', { name: 'Renomear' }))
    expect(screen.getByLabelText('Novo nome').props.value).toBe('Alfa')
    expect(screen.getByLabelText('Novo nome').props.maxLength).toBe(60)
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByLabelText('Novo nome')).toBeNull()
    expect(quantos(api, rota('editar'))).toBe(0)

    await fireEvent.press(screen.getByRole('button', { name: 'Renomear' }))
    await fireEvent.changeText(screen.getByLabelText('Novo nome'), 'Novo Alfa')
    api.rotas[LISTA] = listaDe(renomeada)
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByText('Novo Alfa')).toBeOnTheScreen()
    expect(screen.queryByLabelText('Novo nome')).toBeNull()
    expect(corpoDe(api, rota('editar'))).toEqual({ nome: 'Novo Alfa' })
  })

  it('desativar confirma citando o nome, envia um pedido só e atualiza', async () => {
    const alerta = espiarAlerta()
    let responder: (resposta: Response) => void = () => undefined
    const api = await abrir({
      [LISTA]: listaDe(categoria(1, { nome: 'Alfa' })),
      [rota('desativar')]: () => new Promise<Response>((resolver) => (responder = resolver)),
    })
    await screen.findByText('Alfa')

    await fireEvent.press(screen.getByRole('button', { name: 'Desativar' }))
    const [titulo, mensagem, opcoes] = alerta.mock.calls[0] ?? []
    expect(titulo).toBe('Desativar')
    expect(mensagem).toBe(`A categoria "Alfa" ${caso.efeito}`)
    expect(opcoes?.map((opcao) => opcao.text)).toEqual(['Cancelar', 'Desativar'])
    await act(async () => opcoes?.[0]?.onPress?.())
    expect(quantos(api, rota('desativar'))).toBe(0)

    await act(async () => {
      opcoes?.[1]?.onPress?.()
      opcoes?.[1]?.onPress?.()
    })
    expect(screen.getByRole('button', { name: 'Desativar' })).toBeDisabled()
    expect(quantos(api, rota('desativar'))).toBe(1)

    const depois = categoria(1, { nome: 'Alfa', ativa: false })
    api.rotas[LISTA] = listaDe(depois)
    await act(async () => responder(json(200, depois)))
    expect(await screen.findByText('Inativa')).toBeOnTheScreen()
  })

  it('reativar envia direto e atualiza a lista e as referências do módulo', async () => {
    const alerta = espiarAlerta()
    const invalidadas = jest.spyOn(QueryClient.prototype, 'invalidateQueries')
    const api = await abrir({
      [LISTA]: listaDe(categoria(1, { ativa: false })),
      [rota('reativar')]: () => json(200, categoria(1)),
    })
    await screen.findByText('Inativa')
    invalidadas.mockClear()
    api.rotas[LISTA] = listaDe(categoria(1))
    await fireEvent.press(screen.getByRole('button', { name: 'Reativar' }))
    await waitFor(() => expect(screen.queryByText('Inativa')).toBeNull())
    expect(quantos(api, rota('reativar'))).toBe(1)
    expect(alerta).not.toHaveBeenCalled()
    expect(invalidadas.mock.calls.map(([filtro]) => filtro?.queryKey)).toEqual([
      [caso.modulo, 'categorias'],
      [caso.modulo, 'referencias'],
    ])
  })

  it('um 403 na escrita mostra a mensagem e reconsulta só as ações do módulo', async () => {
    const api = await abrir({ [CRIAR]: erroDaApi(403, 'PERMISSION_DENIED') })
    await screen.findByText(caso.nenhuma)
    const antes = { acoes: quantos(api, caso.acoes), lista: quantos(api, LISTA) }
    await fireEvent.changeText(screen.getByLabelText('Nova categoria'), 'Qualquer')
    await fireEvent.press(screen.getByRole('button', { name: 'Criar categoria' }))
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(quantos(api, caso.acoes)).toBe(antes.acoes + 1))
    expect(quantos(api, LISTA)).toBe(antes.lista)
  })

  it('a falha da lista mostra a mensagem e oferece "Tentar de novo"', async () => {
    const api = await abrir({ [LISTA]: erroDaApi(500, 'ERRO', 'A lista falhou.') })
    expect(await screen.findByText('A lista falhou.')).toBeOnTheScreen()
    api.rotas[LISTA] = listaDe(categoria(1))
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('Categoria 1')).toBeOnTheScreen()
  })
})
