import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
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

const RECUPERAR = 'POST /api/v1/acesso/app/senhas/recuperar/'
const REDEFINIR = 'POST /api/v1/acesso/app/senhas/redefinir/'
const RECUPERACAO_FEITA =
  'Se houver um usuário com esse e-mail, enviamos as instruções para redefinir a senha.'
const SENHA_TROCADA = 'Senha trocada. As sessões abertas foram encerradas.'
const LINK_INVALIDO = 'Este link é inválido ou venceu.'
const SEM_SERVIDOR = 'Não foi possível falar com o servidor. Confira a sua conexão.'
const MUITAS = 'Muitas tentativas. Espere alguns minutos e tente de novo.'
const GENERICO = 'Algo deu errado. Tente de novo.'

const FALHAS: [string, Responder, string][] = [
  ['sem rede', () => Promise.reject(new TypeError('Network request failed')), SEM_SERVIDOR],
  ['limite por IP', erroDaApi(429, 'MUITAS_TENTATIVAS'), MUITAS],
  ['erro do servidor', () => new Response('falhou', { status: 500 }), GENERICO],
]

function rotas(extra: Record<string, Responder> = {}) {
  return {
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
    [RECUPERAR]: semConteudo,
    [REDEFINIR]: semConteudo,
    ...extra,
  }
}

beforeEach(limparArmazenamento)

afterEach(() => {
  jest.restoreAllMocks()
})

function pedidosA(api: ReturnType<typeof apiFalsa>, rota: string) {
  return api.pedidos.filter((pedido) => pedido.rota === rota)
}

// Os motivos de um campo ficam no mesmo grupo do campo.
function grupoDoCampo(rotulo: string) {
  return within(screen.getByLabelText(rotulo).parent!.parent!)
}

async function abrirRecuperacao() {
  await fireEvent.press(await screen.findByRole('button', { name: 'Esqueci a senha' }))
  await screen.findByRole('header', { name: 'Recuperar a senha' })
}

async function pedirInstrucoes(email: string) {
  await fireEvent.changeText(screen.getByLabelText('E-mail'), email)
  await fireEvent.press(screen.getByRole('button', { name: 'Enviar instruções' }))
}

async function colarRedefinicao(token = 'abc123') {
  await fireEvent.press(await screen.findByRole('button', { name: 'Tenho um convite ou um link' }))
  const link = `https://clube.exemplo.org/redefinir-senha/${token}`
  await fireEvent.changeText(await screen.findByLabelText('Link'), link)
  await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }))
  await screen.findByRole('header', { name: 'Nova senha' })
}

async function trocarSenha(senha: string) {
  await fireEvent.changeText(screen.getByLabelText('Nova senha'), senha)
  await fireEvent.press(screen.getByRole('button', { name: 'Trocar a senha' }))
}

describe('recuperação da senha', () => {
  it('"Esqueci a senha" na entrada abre "Recuperar a senha", mesmo sem rede', async () => {
    await abrirApp(apiFalsa(rotas()))
    await screen.findByRole('button', { name: 'Esqueci a senha' })
    await act(async () => definirRede(false))
    expect(screen.getByRole('button', { name: 'Esqueci a senha' })).toBeEnabled()
    await abrirRecuperacao()
    expect(screen).toHavePathname('/recuperar-senha')
    expect(screen.getByLabelText('E-mail')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Enviar instruções' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Voltar' })).toBeOnTheScreen()
    await act(async () => definirRede(true))
    expect(screen.getByRole('button', { name: 'Enviar instruções' })).toBeEnabled()
  })

  it.each(['ana@example.org', 'ninguem@example.org'])(
    'a mesma frase e "Colar o link recebido", com e sem conta (%s)',
    async (email) => {
      const api = apiFalsa(rotas())
      await abrirApp(api)
      await abrirRecuperacao()
      await pedirInstrucoes(email)
      expect(await screen.findByText(RECUPERACAO_FEITA)).toBeOnTheScreen()
      expect(screen.getByRole('button', { name: 'Colar o link recebido' })).toBeOnTheScreen()
      expect(pedidosA(api, RECUPERAR)).toEqual([{ rota: RECUPERAR, autorizacao: null, corpo: { email } }])
    },
  )

  it('"Colar o link recebido" leva a "Abrir um link"', async () => {
    await abrirApp(apiFalsa(rotas()))
    await abrirRecuperacao()
    await pedirInstrucoes('ana@example.org')
    await fireEvent.press(await screen.findByRole('button', { name: 'Colar o link recebido' }))
    expect(await screen.findByRole('header', { name: 'Abrir um link' })).toBeOnTheScreen()
    expect(screen).toHavePathname('/abrir-link')
  })

  it('o formato do e-mail aparece no campo, sem a frase', async () => {
    const motivo = 'Informe um endereço de email válido.'
    const erro = erroDaApi(400, 'VALIDATION_ERROR', 'x', { email: [motivo] })
    await abrirApp(apiFalsa(rotas({ [RECUPERAR]: erro })))
    await abrirRecuperacao()
    await pedirInstrucoes('ana@')
    expect(await grupoDoCampo('E-mail').findByText(motivo)).toBeOnTheScreen()
    expect(screen.queryByText(RECUPERACAO_FEITA)).toBeNull()
    expect(screen.getByLabelText('E-mail')).toHaveDisplayValue('ana@')
  })

  it.each(FALHAS)('%s: o texto do catálogo, sem a frase', async (_caso, falha, texto) => {
    await abrirApp(apiFalsa(rotas({ [RECUPERAR]: falha })))
    await abrirRecuperacao()
    await pedirInstrucoes('ana@example.org')
    expect(await screen.findByText(texto)).toBeOnTheScreen()
    expect(screen.queryByText(RECUPERACAO_FEITA)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Colar o link recebido' })).toBeNull()
  })

  it('"Voltar" leva de volta à entrada', async () => {
    await abrirApp(apiFalsa(rotas()))
    await abrirRecuperacao()
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByLabelText('Nome de usuário ou e-mail')).toBeOnTheScreen()
    expect(screen).toHavePathname('/entrar')
  })
})

describe('redefinição da senha', () => {
  it('nada é pedido antes do envio', async () => {
    const api = apiFalsa(rotas())
    await abrirApp(api)
    await colarRedefinicao()
    expect(screen.getByLabelText('Nova senha')).toBeOnTheScreen()
    expect(pedidosA(api, REDEFINIR)).toHaveLength(0)
  })

  it('leva o token e a senha sem o token de acesso, e mostra a frase e "Entrar"', async () => {
    const api = apiFalsa(rotas())
    await abrirApp(api)
    await colarRedefinicao()
    await trocarSenha('nova-senha-forte-1')
    expect(await screen.findByText(SENHA_TROCADA)).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeOnTheScreen()
    expect(screen.queryByLabelText('Nova senha')).toBeNull()
    expect(pedidosA(api, REDEFINIR)).toEqual([
      { rota: REDEFINIR, autorizacao: null, corpo: { token: 'abc123', senha: 'nova-senha-forte-1' } },
    ])
  })

  it('senha trocada: o token é descartado e "Entrar" leva à entrada', async () => {
    await abrirApp(apiFalsa(rotas()))
    await colarRedefinicao()
    await trocarSenha('nova-senha-forte-1')
    await screen.findByText(SENHA_TROCADA)
    await act(async () => router.push('/nova-senha'))
    await waitFor(() => expect(screen).toHavePathname('/abrir-link'))
    await act(async () => router.back())
    await fireEvent.press(await screen.findByRole('button', { name: 'Entrar' }))
    expect(await screen.findByLabelText('Nome de usuário ou e-mail')).toBeOnTheScreen()
    expect(screen).toHavePathname('/entrar')
    expect(router.canGoBack()).toBe(false)
  })

  it('a senha sai da tela antes de a resposta chegar', async () => {
    let responder: (resposta: Response) => void = () => undefined
    const pendente = () => new Promise<Response>((resolver) => (responder = resolver))
    await abrirApp(apiFalsa(rotas({ [REDEFINIR]: pendente })))
    await colarRedefinicao()
    await trocarSenha('nova-senha-forte-1')
    await waitFor(() => expect(screen.getByLabelText('Nova senha')).toHaveDisplayValue(''))
    expect(screen.getByRole('button', { name: 'Trocar a senha' })).toBeDisabled()
    await act(async () => responder(new Response(null, { status: 204 })))
    expect(await screen.findByText(SENHA_TROCADA)).toBeOnTheScreen()
  })

  it('senha recusada: o motivo no campo, a senha limpa e nova tentativa com o mesmo token', async () => {
    const motivo = 'Esta senha é muito comum.'
    let recusar = true
    const api = apiFalsa(
      rotas({
        [REDEFINIR]: () =>
          recusar ? erroDaApi(400, 'VALIDATION_ERROR', 'x', { senha: [motivo] })() : semConteudo(),
      }),
    )
    await abrirApp(api)
    await colarRedefinicao()
    await trocarSenha('123456')
    expect(await screen.findByText('Confira os campos destacados.')).toBeOnTheScreen()
    expect(grupoDoCampo('Nova senha').getByText(motivo)).toBeOnTheScreen()
    expect(screen.getByLabelText('Nova senha')).toHaveDisplayValue('')
    recusar = false
    await trocarSenha('nova-senha-forte-1')
    expect(await screen.findByText(SENHA_TROCADA)).toBeOnTheScreen()
    const corpos = pedidosA(api, REDEFINIR).map((pedido) => pedido.corpo)
    expect(corpos).toEqual([
      { token: 'abc123', senha: '123456' },
      { token: 'abc123', senha: 'nova-senha-forte-1' },
    ])
  })

  it.each([
    ['link inválido, vencido ou já usado', erroDaApi(400, 'LINK_INVALIDO')],
    ['token recusado pelo formato', erroDaApi(400, 'VALIDATION_ERROR', 'x', { token: ['Muito longo.'] })],
  ])('%s: o texto e "Esqueci a senha", e o token descartado', async (_caso, resposta) => {
    await abrirApp(apiFalsa(rotas({ [REDEFINIR]: resposta })))
    await colarRedefinicao()
    await trocarSenha('nova-senha-forte-1')
    expect(await screen.findByText(LINK_INVALIDO)).toBeOnTheScreen()
    expect(screen.queryByLabelText('Nova senha')).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Esqueci a senha' }))
    expect(await screen.findByRole('header', { name: 'Recuperar a senha' })).toBeOnTheScreen()
    expect(screen).toHavePathname('/recuperar-senha')
    await act(async () => router.push('/nova-senha'))
    await waitFor(() => expect(screen).toHavePathname('/abrir-link'))
  })

  it.each(FALHAS)('%s: o texto do catálogo, e o token continua', async (_caso, falha, texto) => {
    let falhar = true
    const api = apiFalsa(rotas({ [REDEFINIR]: (pedido) => (falhar ? falha(pedido) : semConteudo()) }))
    await abrirApp(api)
    await colarRedefinicao()
    await trocarSenha('nova-senha-forte-1')
    expect(await screen.findByText(texto)).toBeOnTheScreen()
    expect(screen.getByLabelText('Nova senha')).toHaveDisplayValue('')
    falhar = false
    await trocarSenha('nova-senha-forte-1')
    expect(await screen.findByText(SENHA_TROCADA)).toBeOnTheScreen()
    expect(pedidosA(api, REDEFINIR).map((pedido) => pedido.corpo)).toEqual([
      { token: 'abc123', senha: 'nova-senha-forte-1' },
      { token: 'abc123', senha: 'nova-senha-forte-1' },
    ])
  })

  it('sem rede, "Trocar a senha" fica bloqueado e a senha digitada continua', async () => {
    await abrirApp(apiFalsa(rotas()))
    await colarRedefinicao()
    await fireEvent.changeText(screen.getByLabelText('Nova senha'), 'nova-senha-forte-1')
    await act(async () => definirRede(false))
    expect(screen.getByRole('button', { name: 'Trocar a senha' })).toBeDisabled()
    expect(screen.getByLabelText('Nova senha')).toHaveDisplayValue('nova-senha-forte-1')
    await act(async () => definirRede(true))
    expect(screen.getByRole('button', { name: 'Trocar a senha' })).toBeEnabled()
  })
})
