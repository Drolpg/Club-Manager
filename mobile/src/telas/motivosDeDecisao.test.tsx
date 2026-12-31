import { QueryClient } from '@tanstack/react-query'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  abrirCatalogo,
  apiDosCatalogos,
  CRIAR_MOTIVO,
  idDoCatalogo,
  listaDe,
  motivo,
  MOTIVOS,
  rotaDoMotivo,
  TIPOS,
  TIPOS_DE_DECISAO,
} from '@/test/catalogosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { ACOES_DE_APROVACOES } from '@/test/painelFalso'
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
const cartao = (id: string) => within(screen.getByTestId(`motivo-${id}`))
const secao = (codigo: string) => within(screen.getByTestId(`tipo-${codigo}`))
const espiarAlerta = () => jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)

async function abrir(extras: Record<string, Responder> = {}) {
  const api = apiDosCatalogos(extras)
  await abrirCatalogo(api, '/motivos', 'Motivos de decisão')
  return api
}

async function escolherTipo(nome: string) {
  await fireEvent.press(screen.getByRole('button', { name: /^Tipo de decisão,/ }))
  await fireEvent.press(screen.getByRole('radio', { name: nome }))
}

const corpoDe = (api: Awaited<ReturnType<typeof abrir>>, rota: string) =>
  api.pedidos.find((pedido) => pedido.rota === rota)?.corpo

describe('motivos de decisão (RF-169)', () => {
  it('consulta os tipos e todos os motivos e agrupa pelos nomes vindos da API', async () => {
    const consultas: string[] = []
    const api = await abrir({
      [MOTIVOS]: (pedido) => {
        consultas.push(new URL(pedido.url).search)
        return json(200, [
          motivo(1, { texto: 'Fora do prazo' }),
          motivo(2, { texto: 'Duplicado', ativo: false }),
          motivo(3, { texto: 'Sem ação', acoes: [] }),
        ])
      },
    })
    await screen.findByText('Fora do prazo')
    expect(quantos(api, TIPOS_DE_DECISAO)).toBe(1)
    expect(consultas).toEqual(['?todos=true'])

    for (const { codigo, nome } of TIPOS) {
      expect(secao(codigo).getByRole('header', { name: nome })).toBeOnTheScreen()
    }
    expect(secao('tipo_alfa').getByText('Fora do prazo')).toBeOnTheScreen()
    expect(secao('tipo_beta').getByText('Nenhum motivo cadastrado.')).toBeOnTheScreen()
    expect(secao('tipo_alfa').queryByText('Nenhum motivo cadastrado.')).toBeNull()

    expect(cartao(ID).queryByText('Inativo')).toBeNull()
    expect(cartao(ID).getByRole('button', { name: 'Editar' })).toBeOnTheScreen()
    expect(cartao(ID).getByRole('button', { name: 'Desativar' })).toBeOnTheScreen()
    expect(cartao(ID).queryByRole('button', { name: 'Reativar' })).toBeNull()
    expect(cartao(idDoCatalogo(2)).getByText('Inativo')).toBeOnTheScreen()
    expect(cartao(idDoCatalogo(2)).getByRole('button', { name: 'Reativar' })).toBeOnTheScreen()
    expect(cartao(idDoCatalogo(2)).queryByRole('button', { name: 'Desativar' })).toBeNull()
    expect(cartao(idDoCatalogo(3)).queryAllByRole('button')).toHaveLength(0)
  })

  it('criar envia o tipo escolhido, esvazia o texto, atualiza e não repete o pedido', async () => {
    let responder: (resposta: Response) => void = () => undefined
    const api = await abrir({
      [CRIAR_MOTIVO]: () => new Promise<Response>((resolver) => (responder = resolver)),
    })
    await screen.findByRole('header', { name: 'Recusa de teste' })
    expect(screen.getByLabelText('Novo motivo').props.maxLength).toBe(200)
    expect(screen.getByRole('button', { name: /^Tipo de decisão, Escolha o tipo$/ })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Criar' })).not.toBeDisabled()

    await escolherTipo('Estorno de teste')
    await fireEvent.changeText(screen.getByLabelText('Novo motivo'), 'Lançado em duplicidade')
    const criar = screen.getByRole('button', { name: 'Criar' })
    await act(async () => {
      void fireEvent.press(criar)
      void fireEvent.press(criar)
    })
    expect(screen.getByRole('button', { name: 'Criar' })).toBeDisabled()
    expect(quantos(api, CRIAR_MOTIVO)).toBe(1)
    expect(corpoDe(api, CRIAR_MOTIVO)).toEqual({
      tipo_de_decisao: 'tipo_beta',
      texto: 'Lançado em duplicidade',
    })

    const criado = motivo(1, { tipo_de_decisao: 'tipo_beta', texto: 'Lançado em duplicidade' })
    api.rotas[MOTIVOS] = listaDe(criado)
    await act(async () => responder(json(201, criado)))
    expect(await screen.findByText('Lançado em duplicidade')).toBeOnTheScreen()
    expect(screen.getByLabelText('Novo motivo').props.value).toBe('')
  })

  it.each([
    [409, 'MOTIVO_JA_EXISTE', 'Já existe um motivo com este texto neste tipo de decisão.', null],
    [400, 'VALIDATION_ERROR', 'Confira os campos destacados.', 'Texto curto demais.'],
  ])('a recusa %i %s mostra o texto e mantém o digitado', async (status, codigo, texto, doCampo) => {
    const detalhes = doCampo ? { texto: [doCampo] } : null
    await abrir({ [CRIAR_MOTIVO]: erroDaApi(status, codigo, texto, detalhes) })
    await screen.findByRole('header', { name: 'Recusa de teste' })
    await escolherTipo('Recusa de teste')
    await fireEvent.changeText(screen.getByLabelText('Novo motivo'), 'x')
    await fireEvent.press(screen.getByRole('button', { name: 'Criar' }))
    expect(await screen.findByText(texto)).toBeOnTheScreen()
    if (doCampo) expect(screen.getByText(doCampo)).toBeOnTheScreen()
    expect(screen.getByLabelText('Novo motivo').props.value).toBe('x')
  })

  it('editar abre no próprio item; "Cancelar" fecha sem pedido e "Salvar" envia', async () => {
    const editado = motivo(1, { texto: 'Texto novo' })
    const api = await abrir({
      [MOTIVOS]: listaDe(motivo(1, { texto: 'Texto antigo' })),
      [rotaDoMotivo(ID, 'editar')]: () => json(200, editado),
    })
    await screen.findByText('Texto antigo')

    await fireEvent.press(screen.getByRole('button', { name: 'Editar' }))
    expect(screen.getByLabelText('Texto do motivo').props.value).toBe('Texto antigo')
    expect(screen.getByLabelText('Texto do motivo').props.maxLength).toBe(200)
    await fireEvent.changeText(screen.getByLabelText('Texto do motivo'), 'Descartado')
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByLabelText('Texto do motivo')).toBeNull()
    expect(quantos(api, rotaDoMotivo(ID, 'editar'))).toBe(0)

    await fireEvent.press(screen.getByRole('button', { name: 'Editar' }))
    await fireEvent.changeText(screen.getByLabelText('Texto do motivo'), 'Texto novo')
    api.rotas[MOTIVOS] = listaDe(editado)
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByText('Texto novo')).toBeOnTheScreen()
    expect(screen.queryByLabelText('Texto do motivo')).toBeNull()
    expect(corpoDe(api, rotaDoMotivo(ID, 'editar'))).toEqual({ texto: 'Texto novo' })
  })

  it('desativar pede confirmação; "Cancelar" não envia e o toque repetido envia um só', async () => {
    const alerta = espiarAlerta()
    const rota = rotaDoMotivo(ID, 'desativar')
    let responder: (resposta: Response) => void = () => undefined
    const api = await abrir({
      [MOTIVOS]: listaDe(motivo(1)),
      [rota]: () => new Promise<Response>((resolver) => (responder = resolver)),
    })
    await screen.findByText('Motivo 1')

    await fireEvent.press(screen.getByRole('button', { name: 'Desativar' }))
    const [titulo, mensagem, opcoes] = alerta.mock.calls[0] ?? []
    expect(titulo).toBe('Desativar')
    expect(mensagem).toBe(
      'Este motivo deixa de aparecer nas novas decisões. Decisões já registradas mantêm o texto original.',
    )
    expect(opcoes?.map((opcao) => opcao.text)).toEqual(['Cancelar', 'Desativar'])
    await act(async () => opcoes?.[0]?.onPress?.())
    expect(quantos(api, rota)).toBe(0)

    await act(async () => {
      opcoes?.[1]?.onPress?.()
      opcoes?.[1]?.onPress?.()
    })
    expect(screen.getByRole('button', { name: 'Desativar' })).toBeDisabled()
    expect(quantos(api, rota)).toBe(1)

    const depois = motivo(1, { ativo: false })
    api.rotas[MOTIVOS] = listaDe(depois)
    await act(async () => responder(json(200, depois)))
    expect(await screen.findByText('Inativo')).toBeOnTheScreen()
  })

  it('reativar envia direto, sem diálogo', async () => {
    const alerta = espiarAlerta()
    const rota = rotaDoMotivo(ID, 'reativar')
    const api = await abrir({
      [MOTIVOS]: listaDe(motivo(1, { ativo: false })),
      [rota]: () => json(200, motivo(1)),
    })
    await screen.findByText('Inativo')
    api.rotas[MOTIVOS] = listaDe(motivo(1))
    await fireEvent.press(screen.getByRole('button', { name: 'Reativar' }))
    await waitFor(() => expect(screen.queryByText('Inativo')).toBeNull())
    expect(quantos(api, rota)).toBe(1)
    expect(alerta).not.toHaveBeenCalled()
  })

  it.each([
    ['reativar', 'Reativar', false, 'JA_ESTA_ATIVO', 'Este item já está ativo.'],
    ['desativar', 'Desativar', true, 'JA_ESTA_INATIVO', 'Este item já está inativo.'],
  ] as const)('a recusa de %s mostra o texto certo', async (acao, rotulo, ativo, codigo, texto) => {
    const alerta = espiarAlerta()
    await abrir({
      [MOTIVOS]: listaDe(motivo(1, { ativo })),
      [rotaDoMotivo(ID, acao)]: erroDaApi(422, codigo, 'da API'),
    })
    await screen.findByText('Motivo 1')
    await fireEvent.press(screen.getByRole('button', { name: rotulo }))
    if (acao === 'desativar') await act(async () => alerta.mock.calls[0]?.[2]?.[1]?.onPress?.())
    expect(await screen.findByText(texto)).toBeOnTheScreen()
  })

  it('uma escrita atualiza os motivos usados nas decisões das aprovações e do financeiro', async () => {
    const invalidadas = jest.spyOn(QueryClient.prototype, 'invalidateQueries')
    await abrir({
      [MOTIVOS]: listaDe(motivo(1, { ativo: false })),
      [rotaDoMotivo(ID, 'reativar')]: () => json(200, motivo(1)),
    })
    await screen.findByText('Inativo')
    invalidadas.mockClear()
    await fireEvent.press(screen.getByRole('button', { name: 'Reativar' }))
    await waitFor(() => {
      const chaves = invalidadas.mock.calls.map(([filtro]) => filtro?.queryKey)
      expect(chaves).toEqual([
        ['aprovacoes', 'motivos'],
        ['financeiro', 'motivos'],
      ])
    })
  })

  it('um 403 na escrita mostra a mensagem e reconsulta só as ações de aprovações', async () => {
    const api = await abrir({ [CRIAR_MOTIVO]: erroDaApi(403, 'PERMISSION_DENIED') })
    await screen.findByRole('header', { name: 'Recusa de teste' })
    const antes = { acoes: quantos(api, ACOES_DE_APROVACOES), lista: quantos(api, MOTIVOS) }
    await escolherTipo('Recusa de teste')
    await fireEvent.changeText(screen.getByLabelText('Novo motivo'), 'Qualquer')
    await fireEvent.press(screen.getByRole('button', { name: 'Criar' }))
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(quantos(api, ACOES_DE_APROVACOES)).toBe(antes.acoes + 1))
    expect(quantos(api, MOTIVOS)).toBe(antes.lista)
  })

  it('a falha da lista mostra a mensagem e oferece "Tentar de novo"', async () => {
    const api = await abrir({ [MOTIVOS]: erroDaApi(500, 'ERRO', 'A lista falhou.') })
    expect(await screen.findByText('A lista falhou.')).toBeOnTheScreen()
    api.rotas[MOTIVOS] = listaDe(motivo(1))
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('Motivo 1')).toBeOnTheScreen()
  })
})
