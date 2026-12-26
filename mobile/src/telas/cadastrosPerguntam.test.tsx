// Os cadastros da administração perguntam antes de perder o que foi digitado, e dizem quando a mudança valeu.
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { AccessibilityInfo, Alert } from 'react-native'

import { json } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { abrirCatalogo, apiDosCatalogos, CADASTRAR_CHAVE_PIX, chavePix } from '@/test/catalogosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  abrirItens,
  apiDasPermissoes,
  cargoOuSetor,
  detalhe,
  item,
  listaDeItens,
  referencias,
  REFERENCIAS,
  rotaDaClassificacao,
  rotaDoDetalhe,
  rotaDosItens,
} from '@/test/permissoesFalsas'
import { TELAS } from '@/test/telasDosCatalogos'
import {
  abrirMais,
  abrirUsuario,
  idDoUsuario,
  listaDeUsuarios,
  usuarioDoAdmin,
  USUARIOS,
} from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

let anunciar: jest.SpyInstance

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
  anunciar = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockClear()
})

afterEach(() => {
  jest.restoreAllMocks()
})

const SALVA = 'Pronto: a alteração foi salva.'
const ditas = (texto: string) => anunciar.mock.calls.filter(([dito]) => dito === texto).length
const pergunta = () => screen.queryByText('Descartar o que você preencheu?')
const perguntou = () => waitFor(() => expect(pergunta()).toBeOnTheScreen())
const tocar = (nome: string) => fireEvent.press(screen.getByRole('button', { name: nome }))
const em = (caminho: string) => waitFor(() => expect(screen).toHavePathname(caminho))

/** Confirma o diálogo do sistema assim que ele abre. */
const confirmarSempre = () =>
  jest.spyOn(Alert, 'alert').mockImplementation((_titulo, _texto, botoes) => {
    void botoes?.[1]?.onPress?.()
  })

const CAMPO_NOVO: Record<string, string> = {
  '/motivos': 'Novo motivo',
  '/categorias-financeiras': 'Nome',
  '/categorias-de-evento': 'Nova categoria',
  '/categorias-de-documento': 'Nova categoria',
  '/chaves-pix': 'Chave',
}

describe.each(TELAS)('$nome', (tela) => {
  it('sair com o item novo digitado pergunta; vazio, não', async () => {
    await abrirCatalogo(apiDosCatalogos({ [tela.lista]: tela.itens }), tela.rota, tela.titulo)
    await screen.findByText(tela.carregado)
    const campo = CAMPO_NOVO[tela.rota] as string
    await fireEvent.changeText(screen.getByLabelText(campo), 'Texto do teste')

    await tocar('Voltar')
    await perguntou()
    await tocar('Continuar preenchendo')
    expect(screen.getByLabelText(campo)).toHaveDisplayValue('Texto do teste')

    await fireEvent.changeText(screen.getByLabelText(campo), '')
    await tocar('Voltar')
    await em('/')
  })

  it('abrir outra edição com a atual mudada pergunta; sem mudança, não', async () => {
    const api = apiDosCatalogos({ [tela.lista]: tela.itens })
    await abrirCatalogo(api, tela.rota, tela.titulo)
    await screen.findByText(tela.carregado)
    const abrirEdicao = (qual: number) =>
      fireEvent.press(screen.getAllByRole('button', { name: tela.editar })[qual] as never)
    await abrirEdicao(0)
    // A linha aberta perde o botão de editar: o que sobra é o da outra.
    await abrirEdicao(0)
    expect(pergunta()).toBeNull()

    const campos = screen.getAllByDisplayValue(/^(Motivo|Categoria) |^pix\d@/)
    await fireEvent.changeText(campos[0] as never, 'Mudado')
    await abrirEdicao(0)
    expect(pergunta()).toBeOnTheScreen()
    await tocar('Continuar preenchendo')
    expect(screen.getByDisplayValue('Mudado')).toBeOnTheScreen()
  })

  it('desativar diz que valeu', async () => {
    confirmarSempre()
    const api = apiDosCatalogos({ [tela.lista]: tela.itens, [tela.desativar]: () => json(200, {}) })
    await abrirCatalogo(api, tela.rota, tela.titulo)
    await screen.findByText(tela.carregado)

    await tocar('Desativar')

    expect(await screen.findByText(SALVA)).toBeOnTheScreen()
    expect(ditas(SALVA)).toBe(1)
  })
})

it('chaves Pix: o recebedor e a cidade que ficam da chave cadastrada não são algo a perder', async () => {
  confirmarSempre()
  const api = apiDosCatalogos({ [CADASTRAR_CHAVE_PIX]: () => json(201, chavePix(3)) })
  await abrirCatalogo(api, '/chaves-pix', 'Chaves Pix')
  await fireEvent.changeText(screen.getByLabelText('Chave'), 'nova@clube.example')
  await fireEvent.changeText(screen.getByLabelText('Nome do recebedor'), 'Clube Exemplo')
  await fireEvent.changeText(screen.getByLabelText('Cidade'), 'Curitiba')
  await tocar('Cadastrar chave Pix')
  await screen.findByText('Pronto: o novo item está na lista.')
  expect(screen.getByLabelText('Cidade')).toHaveDisplayValue('Curitiba')

  await tocar('Voltar')

  await em('/')
  expect(pergunta()).toBeNull()
})

it('cargos: sair com o nome digitado, ou com uma edição mudada, pergunta', async () => {
  await abrirItens(apiDasPermissoes(undefined, { [rotaDosItens('cargos')]: listaDeItens(item(1)) }), 'cargos')
  await fireEvent.changeText(await screen.findByLabelText('Novo cargo'), 'Tesoureiro')
  await tocar('Voltar')
  await perguntou()
  await tocar('Continuar preenchendo')
  await fireEvent.changeText(screen.getByLabelText('Novo cargo'), '')

  await tocar('Renomear')
  await fireEvent.changeText(screen.getByLabelText('Novo nome'), 'Outro')
  await tocar('Voltar')
  await perguntou()
  await tocar('Descartar')
  await em('/mais')
})

it('telefone: trocar de aba com a edição aberta não perde o que foi digitado', async () => {
  await abrirMais(apiDasPermissoes())
  await fireEvent.press(screen.getByTestId('mais-telefone-trocar'))
  await fireEvent.changeText(screen.getByTestId('mais-telefone-campo'), '11999990000')

  await fireEvent.press(screen.getByRole('tab', { name: 'Início' }))
  await em('/')
  await fireEvent.press(screen.getByRole('tab', { name: 'Mais' }))

  expect(screen.getByTestId('mais-telefone-campo')).toHaveDisplayValue('11999990000')
})

describe('classificação do usuário', () => {
  const ID = idDoUsuario(1)
  const TESOUREIRO = cargoOuSetor(1, 'Tesoureiro')

  async function abrir() {
    const api = apiDasPermissoes(undefined, {
      [USUARIOS]: listaDeUsuarios(usuarioDoAdmin(1)),
      [rotaDoDetalhe(ID)]: () => json(200, detalhe({ acoes: ['classificar'] })),
      [REFERENCIAS]: () => json(200, referencias({ cargos: [{ id: TESOUREIRO.id, nome: 'Tesoureiro' }] })),
      [rotaDaClassificacao(ID)]: () => json(200, detalhe({ acoes: ['classificar'], cargo: TESOUREIRO })),
    })
    await abrirUsuario(api, ID)
    await fireEvent.press(await screen.findByRole('radio', { name: 'Tesoureiro' }))
    return api
  }

  it('sair com a escolha por salvar pergunta', async () => {
    await abrir()
    await tocar('Voltar')
    await perguntou()
    await tocar('Continuar preenchendo')
    expect(screen.getByRole('radio', { name: 'Tesoureiro' })).toBeChecked()
  })

  it('salva, diz que valeu e não pergunta mais', async () => {
    confirmarSempre()
    const api = await abrir()
    api.rotas[rotaDoDetalhe(ID)] = () => json(200, detalhe({ acoes: ['classificar'], cargo: TESOUREIRO }))
    await fireEvent.press(screen.getByTestId('usuario-salvar-classificacao'))

    expect(await within(screen.getByTestId('usuario-rolagem')).findByText(SALVA)).toBeOnTheScreen()
    await waitFor(() => expect(ditas(SALVA)).toBe(1))
    await act(async () => void (await jest.advanceTimersByTimeAsync(100)))
    await tocar('Voltar')
    await em('/')
    expect(pergunta()).toBeNull()
  })
})
