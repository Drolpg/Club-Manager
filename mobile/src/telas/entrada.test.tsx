import { fireEvent, screen, waitFor } from '@testing-library/react-native'

import { apiFalsa, erroDaApi, json, respostaDeLogin, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { googleFalso } from '@/test/googleFalso'
import { marcaDoClube } from '@/test/marcaFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('expo-device', () => ({ modelName: 'Pixel 8' }))
jest.mock('expo-crypto', () => ({ randomUUID: () => '0190a0b0-0000-4000-8000-0000000000d4' }))

const COM_GOOGLE = () => json(200, { google_client_id: 'web-client-id.apps' })
const SEM_GOOGLE = () => json(200, { google_client_id: null })
const CREDENCIAL = { tipo: 'credencial', credencial: 'c' }
const GENERICO = 'Algo deu errado. Tente de novo.'
const SO_POR_CONVITE = 'O acesso é só por convite. Peça um ao administrador.'

beforeEach(() => {
  limparArmazenamento()
  jest.clearAllMocks()
  googleFalso.disponivel.mockResolvedValue(true)
  googleFalso.desfazer.mockResolvedValue(undefined)
})

function rotas(extra: Record<string, Responder> = {}) {
  return { 'GET /api/v1/marca/': marcaDoClube(), 'GET /api/v1/acesso/configuracao/': SEM_GOOGLE, ...extra }
}

async function preencherEEntrar(identificador: string, senha: string) {
  await fireEvent.changeText(await screen.findByLabelText('Nome de usuário ou e-mail'), identificador)
  await fireEvent.changeText(screen.getByLabelText('Senha'), senha)
  await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }))
}

afterEach(() => {
  jest.restoreAllMocks()
})

describe('tela de entrada', () => {
  it('mostra a marca do clube, o aviso de convite e os campos do catálogo', async () => {
    await abrirApp(apiFalsa(rotas()))
    expect(await screen.findByText('Esporte Clube Exemplo')).toBeOnTheScreen()
    expect(screen.getByText('Acesso só por convite.')).toBeOnTheScreen()
    expect(screen.getByText('Use seu nome de usuário ou e-mail cadastrado.')).toBeOnTheScreen()
    expect(screen.getByLabelText('Escudo do clube')).toBeOnTheScreen()
  })

  it('entra com senha: manda o aparelho, guarda o token e abre Início com a saudação', async () => {
    const api = apiFalsa(rotas({ 'POST /api/v1/acesso/app/sessao/': respostaDeLogin() }))
    await abrirApp(api)
    await preencherEEntrar('ana', 'senha-secreta')
    expect(await screen.findByText('Olá, Ana Diretora.')).toBeOnTheScreen()
    expect(guardado.get('cm.token')).toBe('cma_token_novo')
    const login = api.pedidos.find((pedido) => pedido.rota === 'POST /api/v1/acesso/app/sessao/')
    expect(login?.corpo).toMatchObject({
      identificador: 'ana',
      aparelho: {
        plataforma: 'ANDROID',
        modelo: 'Pixel 8',
        instalacao_id: '0190a0b0-0000-4000-8000-0000000000d4',
      },
    })
  })

  it.each([
    [erroDaApi(401, 'CREDENCIAIS_INVALIDAS'), 'Usuário ou senha inválidos.'],
    [erroDaApi(403, 'EMAIL_NAO_VERIFICADO'), 'Falta verificar o seu e-mail para entrar.'],
    [erroDaApi(429, 'MUITAS_TENTATIVAS'), 'Muitas tentativas. Espere alguns minutos e tente de novo.'],
    [erroDaApi(400, 'VALIDATION_ERROR', 'x', { aparelho: { modelo: ['x'] } }), GENERICO],
    [() => new Response('falhou', { status: 500 }), GENERICO],
  ])('erro do login mostra o texto do catálogo e não guarda token (%#)', async (resposta, texto) => {
    await abrirApp(apiFalsa(rotas({ 'POST /api/v1/acesso/app/sessao/': resposta })))
    await preencherEEntrar('ana', 'errada')
    expect(await screen.findByText(texto)).toBeOnTheScreen()
    expect(guardado.has('cm.token')).toBe(false)
  })

  it('erro de campo mostra "Confira os campos destacados." e o motivo no campo', async () => {
    const erro = erroDaApi(400, 'VALIDATION_ERROR', 'x', { senha: ['Este campo é obrigatório.'] })
    await abrirApp(apiFalsa(rotas({ 'POST /api/v1/acesso/app/sessao/': erro })))
    await preencherEEntrar('ana', '')
    expect(await screen.findByText('Confira os campos destacados.')).toBeOnTheScreen()
    expect(screen.getByText('Este campo é obrigatório.')).toBeOnTheScreen()
  })

  it('falha de rede no login mostra o texto de sem servidor', async () => {
    const api = apiFalsa(rotas())
    await abrirApp(api)
    await screen.findByText('Esporte Clube Exemplo')
    await preencherEEntrar('ana', 'x')
    const semServidor = 'Não foi possível falar com o servidor. Confira a sua conexão.'
    expect(await screen.findByText(semServidor)).toBeOnTheScreen()
  })

  it('sem client id do Google, ou sem o Google no aparelho, o botão do Google não aparece', async () => {
    await abrirApp(apiFalsa(rotas()))
    await screen.findByText('Esporte Clube Exemplo')
    expect(screen.queryByRole('button', { name: 'Entrar com o Google' })).toBeNull()
    googleFalso.disponivel.mockResolvedValue(false)
    await abrirApp(apiFalsa(rotas({ 'GET /api/v1/acesso/configuracao/': COM_GOOGLE })))
    await waitFor(() => expect(googleFalso.disponivel).toHaveBeenCalled())
    expect(screen.queryByRole('button', { name: 'Entrar com o Google' })).toBeNull()
  })

  it('entra pelo Google com o client id da API e desfaz a escolha de conta', async () => {
    googleFalso.entrar.mockResolvedValue({ tipo: 'credencial', credencial: 'credencial-do-google' })
    const api = apiFalsa(
      rotas({
        'GET /api/v1/acesso/configuracao/': COM_GOOGLE,
        'POST /api/v1/acesso/app/sessao/google/': respostaDeLogin(),
      }),
    )
    await abrirApp(api)
    await fireEvent.press(await screen.findByRole('button', { name: 'Entrar com o Google' }))
    expect(await screen.findByText('Olá, Ana Diretora.')).toBeOnTheScreen()
    expect(googleFalso.configurar).toHaveBeenCalledWith('web-client-id.apps')
    expect(googleFalso.desfazer).toHaveBeenCalled()
  })

  it('cancelar a escolha de conta do Google não faz pedido nem mostra texto', async () => {
    googleFalso.entrar.mockResolvedValue({ tipo: 'cancelado' })
    const api = apiFalsa(rotas({ 'GET /api/v1/acesso/configuracao/': COM_GOOGLE }))
    await abrirApp(api)
    await fireEvent.press(await screen.findByRole('button', { name: 'Entrar com o Google' }))
    await waitFor(() => expect(googleFalso.entrar).toHaveBeenCalled())
    expect(api.pedidos.some((pedido) => pedido.rota.includes('/sessao/google/'))).toBe(false)
    expect(screen.queryByTestId('entrada-erro')).toBeNull()
  })

  it.each([
    [{ tipo: 'indisponivel' }, null, 'Não foi possível usar o Google neste aparelho.'],
    [CREDENCIAL, erroDaApi(403, 'ACESSO_SO_POR_CONVITE'), SO_POR_CONVITE],
    [CREDENCIAL, erroDaApi(401, 'GOOGLE_INVALIDO'), 'Não foi possível confirmar a sua conta Google.'],
  ])('falha no Google mostra o texto do catálogo (%#)', async (escolha, resposta, texto) => {
    googleFalso.entrar.mockResolvedValue(escolha)
    const extra: Record<string, Responder> = { 'GET /api/v1/acesso/configuracao/': COM_GOOGLE }
    if (resposta) extra['POST /api/v1/acesso/app/sessao/google/'] = resposta
    await abrirApp(apiFalsa(rotas(extra)))
    await fireEvent.press(await screen.findByRole('button', { name: 'Entrar com o Google' }))
    expect(await screen.findByText(texto)).toBeOnTheScreen()
  })

  it('a sessão que terminou à distância mostra o aviso na entrada', async () => {
    guardado.set('cm.token', 'cma_vencido')
    await abrirApp(apiFalsa(rotas({ 'GET /api/v1/acesso/app/sessao/': erroDaApi(401, 'NOT_AUTHENTICATED') })))
    expect(await screen.findByText('Sua sessão terminou. Entre de novo.')).toBeOnTheScreen()
    expect(screen.getByLabelText('Nome de usuário ou e-mail')).toBeOnTheScreen()
  })
})
