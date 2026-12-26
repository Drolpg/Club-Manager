import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  abrirItens,
  apiDasPermissoes,
  idDoItem,
  item,
  listaDeItens,
  rotaDeCriarItem,
  rotaDoItem,
  rotaDosItens,
  type Tipo,
} from '@/test/permissoesFalsas'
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

const ID = idDoItem(1)
const espiarAlerta = () => jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
const cartao = (id: string) => within(screen.getByTestId(`item-${id}`))

describe.each([
  ['cargos', 'cargo', 'Novo cargo', 'Nenhum cargo.', 'CARGO_EM_USO'],
  ['setores', 'setor', 'Novo setor', 'Nenhum setor.', 'SETOR_EM_USO'],
] as const)('%s (RF-169)', (tipo: Tipo, nome, novo, nenhum, emUso) => {
  async function abrir(extras: Parameters<typeof apiDasPermissoes>[1] = {}) {
    const api = apiDasPermissoes(undefined, extras)
    await abrirItens(api, tipo)
    return api
  }

  const comItens = (...itens: ReturnType<typeof item>[]) => ({ [rotaDosItens(tipo)]: listaDeItens(...itens) })

  it('lista cada item com o nome e a situação, e os botões que a API traz', async () => {
    await abrir(
      comItens(
        item(1, { nome: 'Alfa' }),
        item(2, { nome: 'Beta', ativo: false }),
        item(3, { nome: 'Gama', acoes: [] }),
      ),
    )
    await screen.findByText('Alfa')
    expect(cartao(ID).getByText('Ativo')).toBeOnTheScreen()
    expect(cartao(ID).getByRole('button', { name: 'Renomear' })).toBeOnTheScreen()
    expect(cartao(ID).getByRole('button', { name: 'Desativar' })).toBeOnTheScreen()
    expect(cartao(ID).queryByRole('button', { name: 'Reativar' })).toBeNull()
    expect(cartao(idDoItem(2)).getByText('Inativo')).toBeOnTheScreen()
    expect(cartao(idDoItem(2)).getByRole('button', { name: 'Reativar' })).toBeOnTheScreen()
    expect(cartao(idDoItem(2)).queryByRole('button', { name: 'Desativar' })).toBeNull()
    expect(cartao(idDoItem(3)).queryAllByRole('button')).toHaveLength(0)
  })

  it('a lista vazia é dita por extenso', async () => {
    await abrir()
    expect(await screen.findByText(nenhum)).toBeOnTheScreen()
  })

  it('criar acrescenta o item, esvazia o campo e envia um pedido só', async () => {
    let responder: (resposta: Response) => void = () => undefined
    const api = await abrir({
      [rotaDeCriarItem(tipo)]: () => new Promise<Response>((resolver) => (responder = resolver)),
    })
    await screen.findByText(nenhum)
    expect(screen.getByLabelText(novo).props.maxLength).toBe(60)

    await fireEvent.changeText(screen.getByLabelText(novo), 'Tesouraria')
    const criar = screen.getByRole('button', { name: 'Criar' })
    await act(async () => {
      void fireEvent.press(criar)
      void fireEvent.press(criar)
    })
    expect(screen.getByRole('button', { name: 'Criar' })).toBeDisabled()
    expect(quantos(api, rotaDeCriarItem(tipo))).toBe(1)
    expect(api.pedidos.find((pedido) => pedido.rota === rotaDeCriarItem(tipo))?.corpo).toEqual({
      nome: 'Tesouraria',
    })

    const criado = item(1, { nome: 'Tesouraria' })
    api.rotas[rotaDosItens(tipo)] = listaDeItens(criado)
    await act(async () => responder(json(201, criado)))
    expect(await screen.findByText('Tesouraria')).toBeOnTheScreen()
    expect(screen.getByLabelText(novo).props.value).toBe('')
  })

  it.each([
    [409, 'NOME_EM_USO', 'Já existe um item com este nome.'],
    [400, 'VALIDATION_ERROR', 'Confira os campos destacados.'],
  ])('a recusa %i %s mostra o texto e mantém o que foi digitado', async (status, codigo, texto) => {
    await abrir({ [rotaDeCriarItem(tipo)]: erroDaApi(status, codigo, 'da API') })
    await screen.findByText(nenhum)
    await fireEvent.changeText(screen.getByLabelText(novo), 'Repetido')
    await fireEvent.press(screen.getByRole('button', { name: 'Criar' }))
    expect(await screen.findByText(texto)).toBeOnTheScreen()
    expect(screen.getByLabelText(novo).props.value).toBe('Repetido')
  })

  it('renomear edita no próprio item; "Cancelar" fecha sem pedido', async () => {
    const api = await abrir(comItens(item(1, { nome: 'Alfa' })))
    await screen.findByText('Alfa')
    await fireEvent.press(screen.getByRole('button', { name: 'Renomear' }))
    expect(screen.getByLabelText('Novo nome').props.value).toBe('Alfa')
    expect(screen.getByLabelText('Novo nome').props.maxLength).toBe(60)

    await fireEvent.changeText(screen.getByLabelText('Novo nome'), 'Outro')
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByLabelText('Novo nome')).toBeNull()
    expect(screen.getByText('Alfa')).toBeOnTheScreen()
    expect(quantos(api, rotaDoItem(tipo, ID, 'renomear'))).toBe(0)
  })

  it('"Salvar" envia a renomeação e atualiza a lista', async () => {
    const renomeado = item(1, { nome: 'Novo Alfa' })
    const api = await abrir({
      ...comItens(item(1, { nome: 'Alfa' })),
      [rotaDoItem(tipo, ID, 'renomear')]: () => json(200, renomeado),
    })
    await screen.findByText('Alfa')
    await fireEvent.press(screen.getByRole('button', { name: 'Renomear' }))
    await fireEvent.changeText(screen.getByLabelText('Novo nome'), 'Novo Alfa')
    api.rotas[rotaDosItens(tipo)] = listaDeItens(renomeado)
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByText('Novo Alfa')).toBeOnTheScreen()
    expect(screen.queryByLabelText('Novo nome')).toBeNull()
    expect(api.pedidos.find((pedido) => pedido.rota === rotaDoItem(tipo, ID, 'renomear'))?.corpo).toEqual({
      nome: 'Novo Alfa',
    })
  })

  it('nome repetido ao renomear mostra o texto e mantém a edição aberta', async () => {
    await abrir({
      ...comItens(item(1, { nome: 'Alfa' })),
      [rotaDoItem(tipo, ID, 'renomear')]: erroDaApi(409, 'NOME_EM_USO'),
    })
    await screen.findByText('Alfa')
    await fireEvent.press(screen.getByRole('button', { name: 'Renomear' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByText('Já existe um item com este nome.')).toBeOnTheScreen()
    expect(screen.getByLabelText('Novo nome')).toBeOnTheScreen()
  })

  it.each([
    ['desativar', 'Desativar', true, 'sai das opções de classificação e deixa de conceder permissões.'],
    [
      'reativar',
      'Reativar',
      false,
      'volta a aparecer nas opções e as concessões ligadas a ele voltam a valer.',
    ],
  ] as const)('%s pede confirmação, envia um pedido só e atualiza', async (acao, rotulo, ativo, efeito) => {
    const alerta = espiarAlerta()
    const rota = rotaDoItem(tipo, ID, acao)
    let responder: (resposta: Response) => void = () => undefined
    const api = await abrir({
      ...comItens(item(1, { nome: 'Alfa', ativo })),
      [rota]: () => new Promise<Response>((resolver) => (responder = resolver)),
    })
    await screen.findByText('Alfa')

    await fireEvent.press(screen.getByRole('button', { name: rotulo }))
    const [titulo, mensagem, opcoes] = alerta.mock.calls[0] ?? []
    expect(titulo).toBe(rotulo)
    expect(mensagem).toBe(`O ${nome} Alfa ${efeito}`)
    expect(opcoes?.map((opcao) => opcao.text)).toEqual(['Cancelar', rotulo])
    await act(async () => opcoes?.[0]?.onPress?.())
    expect(quantos(api, rota)).toBe(0)

    await act(async () => {
      opcoes?.[1]?.onPress?.()
      opcoes?.[1]?.onPress?.()
    })
    expect(screen.getByRole('button', { name: rotulo })).toBeDisabled()
    expect(quantos(api, rota)).toBe(1)

    const depois = item(1, { nome: 'Alfa', ativo: !ativo })
    api.rotas[rotaDosItens(tipo)] = listaDeItens(depois)
    await act(async () => responder(json(200, depois)))
    expect(await screen.findByText(ativo ? 'Inativo' : 'Ativo')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: rotulo })).toBeNull()
  })

  it.each([
    [1, `1 usuário ativo tem este ${nome}. Reclassifique-os antes de desativar.`],
    [2, `2 usuários ativos têm este ${nome}. Reclassifique-os antes de desativar.`],
  ])('em uso por %i, a recusa diz a quantidade', async (usuarios, texto) => {
    const alerta = espiarAlerta()
    await abrir({
      ...comItens(item(1, { nome: 'Alfa' })),
      [rotaDoItem(tipo, ID, 'desativar')]: erroDaApi(409, emUso, 'da API', { usuarios }),
    })
    await screen.findByText('Alfa')
    await fireEvent.press(screen.getByRole('button', { name: 'Desativar' }))
    await act(async () => alerta.mock.calls[0]?.[2]?.[1]?.onPress?.())
    expect(await screen.findByText(texto)).toBeOnTheScreen()
  })

  it.each([
    ['JA_ESTA_INATIVO', 'Este item já está inativo.'],
    ['CODIGO_SEM_TEXTO', 'Mensagem da API.'],
  ])('a recusa %s mostra o texto certo', async (codigo, texto) => {
    const alerta = espiarAlerta()
    await abrir({
      ...comItens(item(1, { nome: 'Alfa' })),
      [rotaDoItem(tipo, ID, 'desativar')]: erroDaApi(409, codigo, 'Mensagem da API.'),
    })
    await screen.findByText('Alfa')
    await fireEvent.press(screen.getByRole('button', { name: 'Desativar' }))
    await act(async () => alerta.mock.calls[0]?.[2]?.[1]?.onPress?.())
    expect(await screen.findByText(texto)).toBeOnTheScreen()
  })

  it('a falha da lista oferece "Tentar de novo"', async () => {
    const api = await abrir({ [rotaDosItens(tipo)]: erroDaApi(500, 'ERRO', 'A lista falhou.') })
    expect(await screen.findByText('A lista falhou.')).toBeOnTheScreen()
    api.rotas[rotaDosItens(tipo)] = listaDeItens(item(1, { nome: 'Alfa' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    await waitFor(() => expect(screen.getByText('Alfa')).toBeOnTheScreen())
  })

  it('sem rede, o carregado continua e o que fala com a API fica bloqueado', async () => {
    await abrir(comItens(item(1, { nome: 'Alfa' }), item(2, { nome: 'Beta', ativo: false })))
    await screen.findByText('Alfa')
    await fireEvent.press(cartao(ID).getByRole('button', { name: 'Renomear' }))
    await act(async () => definirRede(false))
    expect(screen.getByText('Beta')).toBeOnTheScreen()
    for (const rotulo of ['Criar', 'Salvar', 'Desativar', 'Reativar']) {
      expect(screen.getByRole('button', { name: rotulo })).toBeDisabled()
    }
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeEnabled()
  })
})
