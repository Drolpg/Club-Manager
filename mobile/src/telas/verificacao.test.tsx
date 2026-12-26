import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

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

const VERIFICACAO = 'POST /api/v1/acesso/app/verificacoes/'
const VERIFICADO = 'E-mail verificado. Seu cadastro está concluído.'
const LINK_INVALIDO = 'Este link é inválido ou venceu.'
const TENTE_ENTRAR = 'Tente entrar: a tela oferece o reenvio do link.'
const SEM_SERVIDOR = 'Não foi possível falar com o servidor. Confira a sua conexão.'
const MUITAS = 'Muitas tentativas. Espere alguns minutos e tente de novo.'
const GENERICO = 'Algo deu errado. Tente de novo.'

function rotas(extra: Record<string, Responder> = {}) {
  return {
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
    [VERIFICACAO]: semConteudo,
    ...extra,
  }
}

beforeEach(limparArmazenamento)

afterEach(() => {
  jest.restoreAllMocks()
})

async function colarVerificacao(token = 'abc123') {
  await fireEvent.press(await screen.findByRole('button', { name: 'Tenho um convite ou um link' }))
  const link = `https://clube.exemplo.org/verificar/${token}`
  await fireEvent.changeText(await screen.findByLabelText('Link'), link)
  await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }))
}

function pedidosA(api: ReturnType<typeof apiFalsa>, rota: string) {
  return api.pedidos.filter((pedido) => pedido.rota === rota)
}

describe('verificação do e-mail', () => {
  it('verifica sem o token de acesso e mostra a frase e "Entrar"', async () => {
    const api = apiFalsa(rotas())
    await abrirApp(api)
    await colarVerificacao()
    expect(await screen.findByText(VERIFICADO)).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'Verificação' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeOnTheScreen()
    expect(pedidosA(api, VERIFICACAO)).toEqual([
      { rota: VERIFICACAO, autorizacao: null, corpo: { token: 'abc123' } },
    ])
  })

  it('mostra "Verificando…" enquanto a API não responde', async () => {
    let responder: (resposta: Response) => void = () => undefined
    const pendente = () => new Promise<Response>((resolver) => (responder = resolver))
    await abrirApp(apiFalsa(rotas({ [VERIFICACAO]: pendente })))
    await colarVerificacao()
    expect(await screen.findByText('Verificando…')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Entrar' })).toBeNull()
    await act(async () => responder(new Response(null, { status: 204 })))
    expect(await screen.findByText(VERIFICADO)).toBeOnTheScreen()
  })

  it.each([
    ['link inválido ou vencido', erroDaApi(400, 'LINK_INVALIDO')],
    ['token recusado pelo formato', erroDaApi(400, 'VALIDATION_ERROR', 'x', { token: ['Muito longo.'] })],
  ])('%s: as duas frases e "Entrar"', async (_caso, resposta) => {
    await abrirApp(apiFalsa(rotas({ [VERIFICACAO]: resposta })))
    await colarVerificacao()
    expect(await screen.findByText(LINK_INVALIDO)).toBeOnTheScreen()
    expect(screen.getByText(TENTE_ENTRAR)).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeOnTheScreen()
    expect(screen.queryByText(VERIFICADO)).toBeNull()
  })

  it.each([
    ['sucesso', semConteudo],
    ['link inválido', erroDaApi(400, 'LINK_INVALIDO')],
  ])('%s: o token é descartado e um só pedido sai', async (_caso, resposta) => {
    const api = apiFalsa(rotas({ [VERIFICACAO]: resposta }))
    await abrirApp(api)
    await colarVerificacao()
    await screen.findByRole('button', { name: 'Entrar' })
    await act(async () => router.push('/verificacao'))
    await waitFor(() => expect(screen).toHavePathname('/abrir-link'))
    expect(pedidosA(api, VERIFICACAO)).toHaveLength(1)
  })

  it('"Entrar" leva à entrada e desmonta o fluxo', async () => {
    await abrirApp(apiFalsa(rotas()))
    await colarVerificacao()
    await fireEvent.press(await screen.findByRole('button', { name: 'Entrar' }))
    expect(await screen.findByLabelText('Nome de usuário ou e-mail')).toBeOnTheScreen()
    expect(screen).toHavePathname('/entrar')
    expect(router.canGoBack()).toBe(false)
    await act(async () => router.push('/verificacao'))
    await waitFor(() => expect(screen).toHavePathname('/abrir-link'))
  })

  it.each([
    [() => Promise.reject(new TypeError('Network request failed')), SEM_SERVIDOR],
    [erroDaApi(429, 'MUITAS_TENTATIVAS'), MUITAS],
    [() => new Response('falhou', { status: 500 }), GENERICO],
  ])('falha mostra o texto e "Tentar de novo", com o mesmo token (%#)', async (falha, texto) => {
    let falhar = true
    const api = apiFalsa(rotas({ [VERIFICACAO]: () => (falhar ? falha() : semConteudo()) }))
    await abrirApp(api)
    await colarVerificacao()
    expect(await screen.findByText(texto)).toBeOnTheScreen()
    expect(screen.queryByText(VERIFICADO)).toBeNull()
    falhar = false
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText(VERIFICADO)).toBeOnTheScreen()
    const corpos = pedidosA(api, VERIFICACAO).map((pedido) => pedido.corpo)
    expect(corpos).toEqual([{ token: 'abc123' }, { token: 'abc123' }])
  })

  it('sem rede, a verificação espera com a faixa e sai quando a rede volta', async () => {
    const api = apiFalsa(rotas())
    await abrirApp(api)
    await screen.findByRole('button', { name: 'Tenho um convite ou um link' })
    await act(async () => definirRede(false))
    await colarVerificacao()
    expect(await screen.findByText('Verificando…')).toBeOnTheScreen()
    expect(screen.getByText(/^Sem conexão\./)).toBeOnTheScreen()
    expect(pedidosA(api, VERIFICACAO)).toHaveLength(0)
    await act(async () => definirRede(true))
    expect(await screen.findByText(VERIFICADO)).toBeOnTheScreen()
    expect(pedidosA(api, VERIFICACAO)).toHaveLength(1)
  })

  it('sem rede depois da falha, "Tentar de novo" fica bloqueado', async () => {
    const falha = () => Promise.reject(new TypeError('Network request failed'))
    await abrirApp(apiFalsa(rotas({ [VERIFICACAO]: falha })))
    await colarVerificacao()
    await screen.findByText(SEM_SERVIDOR)
    await act(async () => definirRede(false))
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeDisabled()
    await act(async () => definirRede(true))
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeEnabled()
  })
})

describe('"Verifique seu e-mail"', () => {
  const CADASTRO = 'POST /api/v1/acesso/app/cadastros/'

  async function cadastrarComSenha(api: ReturnType<typeof apiFalsa>) {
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

  function rotasDoCadastro() {
    return rotas({
      'POST /api/v1/acesso/app/convites/consultar/': semConteudo,
      [CADASTRO]: () => json(201, { situacao: 'AGUARDANDO_VERIFICACAO' }),
    })
  }

  it('mostra "Colar o link de verificação", "Reenviar o link" e "Voltar à entrada"', async () => {
    await cadastrarComSenha(apiFalsa(rotasDoCadastro()))
    for (const rotulo of ['Colar o link de verificação', 'Reenviar o link', 'Voltar à entrada']) {
      expect(screen.getByRole('button', { name: rotulo })).toBeOnTheScreen()
    }
  })

  it('"Colar o link de verificação" leva a "Abrir um link", e o link colado verifica', async () => {
    const api = apiFalsa(rotasDoCadastro())
    await cadastrarComSenha(api)
    await fireEvent.press(screen.getByRole('button', { name: 'Colar o link de verificação' }))
    expect(await screen.findByRole('header', { name: 'Abrir um link' })).toBeOnTheScreen()
    expect(screen).toHavePathname('/abrir-link')
    await fireEvent.changeText(screen.getByLabelText('Link'), 'https://clube.exemplo.org/verificar/def456')
    await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }))
    expect(await screen.findByText(VERIFICADO)).toBeOnTheScreen()
    expect(pedidosA(api, VERIFICACAO)).toEqual([
      { rota: VERIFICACAO, autorizacao: null, corpo: { token: 'def456' } },
    ])
  })
})
