import { QueryClient } from '@tanstack/react-query'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  abrirCatalogo,
  apiDosCatalogos,
  categoriaFinanceira,
  idDoCatalogo,
  listaDe,
  rotaDaCategoria,
  rotaDasCategorias,
  rotaDeCriarCategoria,
} from '@/test/catalogosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { ACOES_DO_FINANCEIRO } from '@/test/painelFalso'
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
const LISTA = rotaDasCategorias('financeiro')
const CRIAR = rotaDeCriarCategoria('financeiro')
const rota = (acao: 'renomear' | 'desativar' | 'reativar') => rotaDaCategoria('financeiro', ID, acao)
const cartao = (id: string) => within(screen.getByTestId(`categoria-${id}`))
const espiarAlerta = () => jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)

async function abrir(extras: Record<string, Responder> = {}) {
  const api = apiDosCatalogos(extras)
  await abrirCatalogo(api, '/categorias-financeiras', 'Categorias financeiras')
  return api
}

const corpoDe = (api: Awaited<ReturnType<typeof abrir>>, caminho: string) =>
  api.pedidos.find((pedido) => pedido.rota === caminho)?.corpo

describe('categorias financeiras (RF-169)', () => {
  it('lista todas com nome, natureza, situação e os botões que a API traz', async () => {
    const consultas: string[] = []
    await abrir({
      [LISTA]: (pedido) => {
        consultas.push(new URL(pedido.url).search)
        return json(200, [
          categoriaFinanceira(1, { nome: 'Mensalidade' }),
          categoriaFinanceira(2, { nome: 'Aluguel', natureza: 'SAIDA', ativa: false }),
          categoriaFinanceira(3, { nome: 'Fixa', acoes: [] }),
        ])
      },
    })
    await screen.findByText('Mensalidade')
    expect(consultas).toEqual(['?todas=true'])
    expect(cartao(ID).getByText('Entrada')).toBeOnTheScreen()
    expect(cartao(ID).queryByText('Inativa')).toBeNull()
    expect(cartao(ID).getByRole('button', { name: 'Renomear' })).toBeOnTheScreen()
    expect(cartao(ID).getByRole('button', { name: 'Desativar' })).toBeOnTheScreen()
    expect(cartao(idDoCatalogo(2)).getByText('Saída')).toBeOnTheScreen()
    expect(cartao(idDoCatalogo(2)).getByText('Inativa')).toBeOnTheScreen()
    expect(cartao(idDoCatalogo(2)).getByRole('button', { name: 'Reativar' })).toBeOnTheScreen()
    expect(cartao(idDoCatalogo(2)).queryByRole('button', { name: 'Desativar' })).toBeNull()
    expect(cartao(idDoCatalogo(3)).queryAllByRole('button')).toHaveLength(0)
  })

  it('a lista vazia é dita por extenso', async () => {
    await abrir()
    expect(await screen.findByText('Nenhuma categoria financeira.')).toBeOnTheScreen()
  })

  it('criar envia nome e natureza, esvazia o nome, atualiza e não repete o pedido', async () => {
    let responder: (resposta: Response) => void = () => undefined
    const api = await abrir({
      [CRIAR]: () => new Promise<Response>((resolver) => (responder = resolver)),
    })
    await screen.findByText('Nenhuma categoria financeira.')
    expect(screen.getByRole('header', { name: 'Nova categoria' })).toBeOnTheScreen()
    expect(screen.getByLabelText('Nome').props.maxLength).toBe(80)
    expect(screen.getByRole('radio', { name: 'Entrada' })).toBeChecked()

    await fireEvent.press(screen.getByRole('radio', { name: 'Saída' }))
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Transporte')
    const criar = screen.getByRole('button', { name: 'Criar categoria' })
    await act(async () => {
      void fireEvent.press(criar)
      void fireEvent.press(criar)
    })
    expect(screen.getByRole('button', { name: 'Criar categoria' })).toBeDisabled()
    expect(quantos(api, CRIAR)).toBe(1)
    expect(corpoDe(api, CRIAR)).toEqual({ nome: 'Transporte', natureza: 'SAIDA' })

    const criada = categoriaFinanceira(1, { nome: 'Transporte', natureza: 'SAIDA' })
    api.rotas[LISTA] = listaDe(criada)
    await act(async () => responder(json(201, criada)))
    expect(await screen.findByText('Transporte')).toBeOnTheScreen()
    expect(screen.getByLabelText('Nome').props.value).toBe('')
  })

  it.each([
    [409, 'CATEGORIA_JA_EXISTE', 'Já existe uma categoria com este nome e natureza.', null],
    [400, 'VALIDATION_ERROR', 'Confira os campos destacados.', 'Nome curto demais.'],
  ])('a recusa %i %s mostra o texto e mantém o digitado', async (status, codigo, texto, doCampo) => {
    await abrir({
      [CRIAR]: erroDaApi(status, codigo, 'da API', doCampo ? { nome: [doCampo] } : null),
    })
    await screen.findByText('Nenhuma categoria financeira.')
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'x')
    await fireEvent.press(screen.getByRole('button', { name: 'Criar categoria' }))
    expect(await screen.findByText(texto)).toBeOnTheScreen()
    if (doCampo) expect(screen.getByText(doCampo)).toBeOnTheScreen()
    expect(screen.getByLabelText('Nome').props.value).toBe('x')
  })

  it('renomear abre no próprio item; "Cancelar" fecha sem pedido e "Salvar nome" envia', async () => {
    const renomeada = categoriaFinanceira(1, { nome: 'Doação' })
    const api = await abrir({
      [LISTA]: listaDe(categoriaFinanceira(1, { nome: 'Patrocínio' })),
      [rota('renomear')]: () => json(200, renomeada),
    })
    await screen.findByText('Patrocínio')

    await fireEvent.press(screen.getByRole('button', { name: 'Renomear' }))
    expect(screen.getByLabelText('Novo nome da categoria').props.value).toBe('Patrocínio')
    expect(screen.getByLabelText('Novo nome da categoria').props.maxLength).toBe(80)
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByLabelText('Novo nome da categoria')).toBeNull()
    expect(quantos(api, rota('renomear'))).toBe(0)

    await fireEvent.press(screen.getByRole('button', { name: 'Renomear' }))
    await fireEvent.changeText(screen.getByLabelText('Novo nome da categoria'), 'Doação')
    api.rotas[LISTA] = listaDe(renomeada)
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar nome' }))
    expect(await screen.findByText('Doação')).toBeOnTheScreen()
    expect(screen.queryByLabelText('Novo nome da categoria')).toBeNull()
    expect(corpoDe(api, rota('renomear'))).toEqual({ nome: 'Doação' })
  })

  it('desativar confirma citando o nome, envia um pedido só e atualiza', async () => {
    const alerta = espiarAlerta()
    let responder: (resposta: Response) => void = () => undefined
    const api = await abrir({
      [LISTA]: listaDe(categoriaFinanceira(1, { nome: 'Rifa' })),
      [rota('desativar')]: () => new Promise<Response>((resolver) => (responder = resolver)),
    })
    await screen.findByText('Rifa')

    await fireEvent.press(screen.getByRole('button', { name: 'Desativar' }))
    const [titulo, mensagem, opcoes] = alerta.mock.calls[0] ?? []
    expect(titulo).toBe('Desativar')
    expect(mensagem).toBe(
      'A categoria "Rifa" sai das opções para novos lançamentos. Os registros antigos mantêm a categoria.',
    )
    expect(opcoes?.map((opcao) => opcao.text)).toEqual(['Cancelar', 'Desativar'])
    await act(async () => opcoes?.[0]?.onPress?.())
    expect(quantos(api, rota('desativar'))).toBe(0)

    await act(async () => {
      opcoes?.[1]?.onPress?.()
      opcoes?.[1]?.onPress?.()
    })
    expect(screen.getByRole('button', { name: 'Desativar' })).toBeDisabled()
    expect(quantos(api, rota('desativar'))).toBe(1)

    const depois = categoriaFinanceira(1, { nome: 'Rifa', ativa: false })
    api.rotas[LISTA] = listaDe(depois)
    await act(async () => responder(json(200, depois)))
    expect(await screen.findByText('Inativa')).toBeOnTheScreen()
  })

  it('reativar envia direto e atualiza a lista, os gastos e os filtros', async () => {
    const alerta = espiarAlerta()
    const invalidadas = jest.spyOn(QueryClient.prototype, 'invalidateQueries')
    const api = await abrir({
      [LISTA]: listaDe(categoriaFinanceira(1, { ativa: false })),
      [rota('reativar')]: () => json(200, categoriaFinanceira(1)),
    })
    await screen.findByText('Inativa')
    invalidadas.mockClear()
    api.rotas[LISTA] = listaDe(categoriaFinanceira(1))
    await fireEvent.press(screen.getByRole('button', { name: 'Reativar' }))
    await waitFor(() => expect(screen.queryByText('Inativa')).toBeNull())
    expect(quantos(api, rota('reativar'))).toBe(1)
    expect(alerta).not.toHaveBeenCalled()
    expect(invalidadas.mock.calls.map(([filtro]) => filtro?.queryKey)).toEqual([
      ['financeiro', 'categorias'],
      ['financeiro', 'referencias-gastos'],
    ])
  })

  it.each([
    ['JA_ESTA_ATIVO', 'Este item já está ativo.'],
    ['JA_ESTA_INATIVO', 'Este item já está inativo.'],
  ])('a recusa %s mostra o texto do catálogo', async (codigo, texto) => {
    await abrir({
      [LISTA]: listaDe(categoriaFinanceira(1, { ativa: false })),
      [rota('reativar')]: erroDaApi(422, codigo, 'da API'),
    })
    await screen.findByText('Inativa')
    await fireEvent.press(screen.getByRole('button', { name: 'Reativar' }))
    expect(await screen.findByText(texto)).toBeOnTheScreen()
  })

  it('um 403 na escrita mostra a mensagem e reconsulta só as ações do financeiro', async () => {
    const api = await abrir({ [CRIAR]: erroDaApi(403, 'PERMISSION_DENIED') })
    await screen.findByText('Nenhuma categoria financeira.')
    const antes = { acoes: quantos(api, ACOES_DO_FINANCEIRO), lista: quantos(api, LISTA) }
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Qualquer')
    await fireEvent.press(screen.getByRole('button', { name: 'Criar categoria' }))
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(quantos(api, ACOES_DO_FINANCEIRO)).toBe(antes.acoes + 1))
    expect(quantos(api, LISTA)).toBe(antes.lista)
  })

  it('a falha da lista mostra a mensagem e oferece "Tentar de novo"', async () => {
    const api = await abrir({ [LISTA]: erroDaApi(500, 'ERRO', 'A lista falhou.') })
    expect(await screen.findByText('A lista falhou.')).toBeOnTheScreen()
    api.rotas[LISTA] = listaDe(categoriaFinanceira(1))
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('Categoria 1')).toBeOnTheScreen()
  })
})
