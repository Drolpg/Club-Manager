import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'

import { apiFalsa, erroDaApi, json, semConteudo, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { limparArmazenamento } from '@/test/armazenamentoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'
import { definirRede } from '@/test/redeFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('expo-device', () => ({ modelName: 'Pixel 8' }))
jest.mock('expo-crypto', () => ({ randomUUID: () => '0190a0b0-0000-4000-8000-0000000000d4' }))

const LOGIN = 'POST /api/v1/acesso/app/sessao/'
const REENVIO = 'POST /api/v1/acesso/app/verificacoes/reenviar/'
const CADASTRO = 'POST /api/v1/acesso/app/cadastros/'
const FALTA_VERIFICAR = 'Falta verificar o seu e-mail para entrar.'
const REENVIO_FEITO =
  'Se este usuário ainda precisa verificar o e-mail, enviamos outro link para o endereço cadastrado.'
const SEM_SERVIDOR = 'Não foi possível falar com o servidor. Confira a sua conexão.'
const MUITAS = 'Muitas tentativas. Espere alguns minutos e tente de novo.'
const GENERICO = 'Algo deu errado. Tente de novo.'
const BOTAO_DA_ENTRADA = 'Reenviar o link de verificação'

function rotas(extra: Record<string, Responder> = {}) {
  return {
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
    [LOGIN]: erroDaApi(403, 'EMAIL_NAO_VERIFICADO'),
    [REENVIO]: semConteudo,
    ...extra,
  }
}

beforeEach(limparArmazenamento)

afterEach(() => {
  jest.restoreAllMocks()
})

async function tentarEntrar(identificador: string) {
  await fireEvent.changeText(await screen.findByLabelText('Nome de usuário ou e-mail'), identificador)
  await fireEvent.changeText(screen.getByLabelText('Senha'), 'senha-qualquer')
  await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }))
}

function pedidosA(api: ReturnType<typeof apiFalsa>, rota: string) {
  return api.pedidos.filter((pedido) => pedido.rota === rota)
}

const FALHAS: [string, Responder, string][] = [
  ['sem rede', () => Promise.reject(new TypeError('Network request failed')), SEM_SERVIDOR],
  ['limite por IP', erroDaApi(429, 'MUITAS_TENTATIVAS'), MUITAS],
  ['erro do servidor', () => new Response('falhou', { status: 500 }), GENERICO],
]

describe('reenvio da verificação na entrada', () => {
  it('o botão não aparece antes do login nem com outro erro', async () => {
    await abrirApp(apiFalsa(rotas({ [LOGIN]: erroDaApi(400, 'CREDENCIAIS_INVALIDAS') })))
    await screen.findByLabelText('Nome de usuário ou e-mail')
    expect(screen.queryByRole('button', { name: BOTAO_DA_ENTRADA })).toBeNull()
    await tentarEntrar('ana')
    await screen.findByText('Usuário ou senha inválidos.')
    expect(screen.queryByRole('button', { name: BOTAO_DA_ENTRADA })).toBeNull()
  })

  it('depois de "falta verificar", reenvia com o que foi digitado, sem o token de acesso', async () => {
    const api = apiFalsa(rotas())
    await abrirApp(api)
    await tentarEntrar('carla@example.org')
    expect(await screen.findByText(FALTA_VERIFICAR)).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: BOTAO_DA_ENTRADA }))
    expect(await screen.findByText(REENVIO_FEITO)).toBeOnTheScreen()
    expect(pedidosA(api, REENVIO)).toEqual([
      { rota: REENVIO, autorizacao: null, corpo: { identificador: 'carla@example.org' } },
    ])
  })

  it.each(['carla', 'ninguem@example.org'])(
    'a mesma frase com e sem conta (%s)',
    async (identificador) => {
      await abrirApp(apiFalsa(rotas()))
      await tentarEntrar(identificador)
      await fireEvent.press(await screen.findByRole('button', { name: BOTAO_DA_ENTRADA }))
      expect(await screen.findByText(REENVIO_FEITO)).toBeOnTheScreen()
    },
  )

  it.each(FALHAS)('%s: o texto do catálogo, sem a frase do reenvio', async (_caso, falha, texto) => {
    await abrirApp(apiFalsa(rotas({ [REENVIO]: falha })))
    await tentarEntrar('carla')
    await fireEvent.press(await screen.findByRole('button', { name: BOTAO_DA_ENTRADA }))
    expect(await screen.findByText(texto)).toBeOnTheScreen()
    expect(screen.queryByText(REENVIO_FEITO)).toBeNull()
  })

  it('sem rede, o botão de reenvio fica bloqueado', async () => {
    await abrirApp(apiFalsa(rotas()))
    await tentarEntrar('carla')
    await screen.findByRole('button', { name: BOTAO_DA_ENTRADA })
    await act(async () => definirRede(false))
    expect(screen.getByRole('button', { name: BOTAO_DA_ENTRADA })).toBeDisabled()
    await act(async () => definirRede(true))
    expect(screen.getByRole('button', { name: BOTAO_DA_ENTRADA })).toBeEnabled()
  })

  it('uma nova tentativa de entrar tira a frase do reenvio', async () => {
    await abrirApp(apiFalsa(rotas()))
    await tentarEntrar('carla')
    await fireEvent.press(await screen.findByRole('button', { name: BOTAO_DA_ENTRADA }))
    await screen.findByText(REENVIO_FEITO)
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }))
    await waitFor(() => expect(screen.queryByText(REENVIO_FEITO)).toBeNull())
    expect(await screen.findByText(FALTA_VERIFICAR)).toBeOnTheScreen()
  })
})

describe('reenvio em "Verifique seu e-mail"', () => {
  async function chegarAVerifique(api: ReturnType<typeof apiFalsa>) {
    await abrirApp(api)
    await fireEvent.press(await screen.findByRole('button', { name: 'Tenho um convite ou um link' }))
    const link = 'https://clube.exemplo.org/convite/abc123'
    await fireEvent.changeText(await screen.findByLabelText('Link'), link)
    await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }))
    await fireEvent.changeText(await screen.findByLabelText('Nome'), 'Carla Convidada')
    await fireEvent.changeText(screen.getByLabelText('Nome de usuário'), 'carla')
    await fireEvent.changeText(screen.getByLabelText('Telefone'), '(11) 98888-7777')
    await fireEvent.changeText(screen.getByLabelText('E-mail'), 'carla@example.org')
    await fireEvent.changeText(screen.getByLabelText('Senha'), 'senha-forte-123')
    await fireEvent.press(screen.getByRole('button', { name: 'Cadastrar' }))
    await screen.findByRole('header', { name: 'Verifique seu e-mail' })
  }

  function rotasDoCadastro(extra: Record<string, Responder> = {}) {
    return rotas({
      'POST /api/v1/acesso/app/convites/consultar/': semConteudo,
      [CADASTRO]: () => json(201, { situacao: 'AGUARDANDO_VERIFICACAO' }),
      ...extra,
    })
  }

  it('"Reenviar o link" pede o reenvio com o e-mail informado e mostra a frase', async () => {
    const api = apiFalsa(rotasDoCadastro())
    await chegarAVerifique(api)
    await fireEvent.press(screen.getByRole('button', { name: 'Reenviar o link' }))
    expect(await screen.findByText(REENVIO_FEITO)).toBeOnTheScreen()
    expect(pedidosA(api, REENVIO)).toEqual([
      { rota: REENVIO, autorizacao: null, corpo: { identificador: 'carla@example.org' } },
    ])
  })

  it.each(FALHAS)('%s: o texto do catálogo, sem a frase do reenvio', async (_caso, falha, texto) => {
    await chegarAVerifique(apiFalsa(rotasDoCadastro({ [REENVIO]: falha })))
    await fireEvent.press(screen.getByRole('button', { name: 'Reenviar o link' }))
    expect(await screen.findByText(texto)).toBeOnTheScreen()
    expect(screen.queryByText(REENVIO_FEITO)).toBeNull()
  })

  it('sem rede, "Reenviar o link" fica bloqueado e os outros botões não', async () => {
    await chegarAVerifique(apiFalsa(rotasDoCadastro()))
    await act(async () => definirRede(false))
    expect(screen.getByRole('button', { name: 'Reenviar o link' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Colar o link de verificação' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Voltar à entrada' })).toBeEnabled()
    await act(async () => definirRede(true))
    expect(screen.getByRole('button', { name: 'Reenviar o link' })).toBeEnabled()
  })
})
