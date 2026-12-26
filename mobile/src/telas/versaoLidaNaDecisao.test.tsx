// A decisão vale só para a versão que a pessoa tinha na tela ao abrir o formulário. Se o pedido muda, ela é
// avisada, confere a versão nova e só então decide; nada é reenviado sozinho (RF-036 a RF-038).
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import {
  abrirDetalhe,
  apiDoDetalhe,
  comando,
  detalhe,
  DETALHE,
  FILA,
  MOTIVOS,
  pedidosDe,
  versao,
} from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const MOTIVO = { id: '0190a0b0-0000-7000-8000-0000000000e1', texto: 'Dentro do orçamento' }
const MUDOU = 'Este pedido mudou depois que você o abriu. Confira a versão atual antes de decidir.'
const NAO_VALE_MAIS =
  'Este pedido mudou depois que você o abriu, e esta ação não vale mais. Veja a situação atual.'
const JA_CONFERI = 'Já conferi a versão atual'
const DECISOES = [
  ['Aprovar', 'aprovar'],
  ['Contestar', 'contestar'],
  ['Recusar', 'recusar'],
] as const

const ACOES_DE_QUEM_DECIDE = { acoes: ['aprovar', 'contestar', 'recusar'] }
const REENVIADO = detalhe({
  ...ACOES_DE_QUEM_DECIDE,
  numero_da_versao_atual: 2,
  versoes: [versao(), versao({ numero: 2, valor: '10000.00', resumo: 'Pedido reenviado' })],
})
const desatualizada = erroDaApi(409, 'VERSAO_DESATUALIZADA', MUDOU)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const api = (extras: Record<string, Responder> = {}) =>
  apiDoDetalhe(ACOES_DE_QUEM_DECIDE, { [MOTIVOS]: () => json(200, [MOTIVO]), ...extras })

const formulario = () => within(screen.getByTestId('formulario-da-acao'))
const confirmar = () => formulario().getByRole('button', { name: 'Confirmar' })

async function abrirEPreencher(falsa: ReturnType<typeof api>, rotulo: string) {
  await abrirDetalhe(falsa)
  await fireEvent.press(await screen.findByRole('button', { name: rotulo }))
  await fireEvent.press(await formulario().findByRole('radio', { name: MOTIVO.texto }))
  await fireEvent.changeText(formulario().getByLabelText('Texto (opcional)'), 'Texto digitado')
  if (rotulo === 'Contestar') {
    await fireEvent.changeText(formulario().getByLabelText('Mensagem ao solicitante'), 'Mensagem digitada')
  }
}

const puxarParaAtualizar = () =>
  act(async () => {
    screen.getByTestId('detalhe-da-solicitacao').props.refreshControl.props.onRefresh()
  })

describe('a decisão leva a versão lida', () => {
  it.each(DECISOES)('%s manda a versão que estava na tela ao abrir o formulário', async (rotulo, acao) => {
    const falsa = api({ [DETALHE]: () => json(200, REENVIADO), [comando(acao)]: () => json(200, {}) })
    await abrirEPreencher(falsa, rotulo)

    await fireEvent.press(confirmar())

    await waitFor(() => expect(pedidosDe(falsa, comando(acao))).toHaveLength(1))
    expect(pedidosDe(falsa, comando(acao))[0]?.corpo).toMatchObject({ versao: 2 })
  })

  it.each(DECISOES)('%s com o pedido mudando na tela: avisa e espera a conferência', async (rotulo, acao) => {
    const falsa = api({ [comando(acao)]: () => json(200, {}) })
    await abrirEPreencher(falsa, rotulo)
    expect(screen.queryByRole('button', { name: JA_CONFERI })).toBeNull()

    falsa.rotas[DETALHE] = () => json(200, REENVIADO)
    await puxarParaAtualizar()

    expect(await screen.findByRole('alert')).toHaveTextContent(MUDOU)
    expect(screen.getByText('R$ 10.000,00')).toBeOnTheScreen()
    expect(confirmar()).toBeDisabled()
    expect(formulario().getByLabelText('Texto (opcional)').props.value).toBe('Texto digitado')

    await fireEvent.press(formulario().getByRole('button', { name: JA_CONFERI }))
    expect(screen.queryByText(MUDOU)).toBeNull()
    expect(formulario().getByLabelText('Texto (opcional)').props.value).toBe('Texto digitado')
    await fireEvent.press(confirmar())

    await waitFor(() => expect(pedidosDe(falsa, comando(acao))).toHaveLength(1))
    expect(pedidosDe(falsa, comando(acao))[0]?.corpo).toMatchObject({ versao: 2, texto: 'Texto digitado' })
  })
})

describe('a API recusa a versão antiga', () => {
  it('fica bloqueado até a versão nova estar na tela; o texto fica e nada é reenviado', async () => {
    const falsa = api({ [comando('aprovar')]: desatualizada })
    await abrirEPreencher(falsa, 'Aprovar')
    const naFila = pedidosDe(falsa, FILA).length
    let responder: (resposta: Response) => void = () => undefined
    falsa.rotas[DETALHE] = () => new Promise<Response>((resolver) => (responder = resolver))

    await fireEvent.press(confirmar())
    await waitFor(() => expect(pedidosDe(falsa, DETALHE)).toHaveLength(2))
    // O renderRouter liga os temporizadores falsos: a tela se redesenha ao adiantá-los, e segue bloqueada.
    await act(async () => void (await jest.advanceTimersByTimeAsync(1000)))
    expect(confirmar()).toBeDisabled()
    expect(screen.queryByRole('button', { name: JA_CONFERI })).toBeNull()

    await act(async () => responder(json(200, REENVIADO)))

    expect(await screen.findByRole('button', { name: JA_CONFERI })).toBeOnTheScreen()
    expect(screen.getAllByText(MUDOU)).toHaveLength(1)
    expect(screen.getByRole('alert')).toHaveTextContent(MUDOU)
    expect(screen.getByText('R$ 10.000,00')).toBeOnTheScreen()
    expect(confirmar()).toBeDisabled()
    expect(formulario().getByLabelText('Texto (opcional)').props.value).toBe('Texto digitado')
    expect(pedidosDe(falsa, FILA).length).toBeGreaterThan(naFila)
    expect(pedidosDe(falsa, comando('aprovar')).map((p) => p.corpo)).toEqual([
      expect.objectContaining({ versao: 1 }),
    ])
  })

  it('sem conseguir a versão nova, mostra a recusa e não troca a versão guardada', async () => {
    const falsa = api({ [comando('aprovar')]: desatualizada })
    await abrirEPreencher(falsa, 'Aprovar')
    falsa.rotas[DETALHE] = erroDaApi(500, 'ERRO_DE_TESTE')

    await fireEvent.press(confirmar())
    expect(await screen.findByText(MUDOU)).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: JA_CONFERI })).toBeNull()

    await fireEvent.press(confirmar())
    await waitFor(() => expect(pedidosDe(falsa, comando('aprovar'))).toHaveLength(2))
    for (const pedido of pedidosDe(falsa, comando('aprovar'))) {
      expect(pedido.corpo).toMatchObject({ versao: 1 })
    }
  })

  it.each([
    ['nenhuma ação', []],
    ['outra ação', ['cancelar']],
  ])('se a situação mudou e sobra %s, fecha o formulário e mostra a atual', async (_caso, acoes) => {
    const falsa = api({ [comando('aprovar')]: erroDaApi(422, 'NAO_ESTA_EM_ANALISE', 'Não está em análise.') })
    await abrirEPreencher(falsa, 'Aprovar')
    falsa.rotas[DETALHE] = () => json(200, detalhe({ situacao: 'RETIRADA', acoes }))

    await fireEvent.press(confirmar())

    expect(await screen.findByLabelText('Situação: Retirada')).toBeOnTheScreen()
    await waitFor(() => expect(screen.queryByTestId('formulario-da-acao')).toBeNull())
    expect(screen.getByRole('alert')).toHaveTextContent(NAO_VALE_MAIS)
  })
})
