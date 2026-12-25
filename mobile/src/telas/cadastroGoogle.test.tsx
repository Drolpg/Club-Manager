import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

import {
  apiFalsa,
  erroDaApi,
  json,
  respostaDeLogin,
  semConteudo,
  USUARIO_A,
  type Responder,
} from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { googleFalso } from '@/test/googleFalso'
import { marcaDoClube } from '@/test/marcaFalsa'
import { definirNotificacoes, limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('expo-device', () => ({ modelName: 'Pixel 8' }))
jest.mock('expo-crypto', () => ({ randomUUID: () => '0190a0b0-0000-4000-8000-0000000000d4' }))

const CONSULTA = 'POST /api/v1/acesso/app/convites/consultar/'
const CADASTRO = 'POST /api/v1/acesso/app/cadastros/'
const CADASTRO_GOOGLE = 'POST /api/v1/acesso/app/cadastros/google/'
const REGISTRO_DO_PUSH = 'POST /api/v1/notificacoes/aparelhos/'
const COM_GOOGLE = () => json(200, { google_client_id: 'web-client-id.apps' })
const SEM_GOOGLE = () => json(200, { google_client_id: null })
const CONFIRMADA = 'Conta Google confirmada. Complete os dados abaixo.'
const CONTA_JA_EXISTE = 'Já existe um usuário com este e-mail. Entre com ele.'
const GOOGLE_INVALIDO = 'Não foi possível confirmar a sua conta Google.'
const ESCOLHA = { tipo: 'credencial', credencial: 'credencial-do-google', nome: 'Carla' }
const NOVO = { ...USUARIO_A, nome: 'Carla Convidada', nome_de_usuario: 'carla', email: 'carla@example.org' }

function rotas(extra: Record<string, Responder> = {}) {
  return {
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': COM_GOOGLE,
    [CONSULTA]: semConteudo,
    [REGISTRO_DO_PUSH]: semConteudo,
    'GET /api/v1/notificacoes/resumo/': () => json(200, { nao_lidas: 0 }),
    ...extra,
  }
}

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  jest.clearAllMocks()
  googleFalso.disponivel.mockResolvedValue(true)
  googleFalso.desfazer.mockResolvedValue(undefined)
  googleFalso.entrar.mockResolvedValue(ESCOLHA)
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrirCadastro(api: ReturnType<typeof apiFalsa>) {
  await abrirApp(api)
  await fireEvent.press(await screen.findByRole('button', { name: 'Tenho um convite ou um link' }))
  await fireEvent.changeText(await screen.findByLabelText('Link'), 'https://clube.exemplo.org/convite/abc123')
  await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }))
  await screen.findByRole('button', { name: 'Cadastrar' })
}

async function escolherContaGoogle() {
  await fireEvent.press(await screen.findByRole('button', { name: 'Continuar com o Google' }))
  expect(await screen.findByText(CONFIRMADA)).toBeOnTheScreen()
}

async function completarECadastrar() {
  await fireEvent.changeText(screen.getByLabelText('Nome de usuário'), 'carla')
  await fireEvent.changeText(screen.getByLabelText('Telefone'), '11988887777')
  await fireEvent.changeText(screen.getByLabelText('Senha'), 'senha-forte-123')
  await fireEvent.press(screen.getByRole('button', { name: 'Cadastrar' }))
}

function pedidosA(api: ReturnType<typeof apiFalsa>, rota: string) {
  return api.pedidos.filter((pedido) => pedido.rota === rota)
}

describe('cadastro pelo Google', () => {
  it('o botão aparece com o client id da API e o Google no aparelho', async () => {
    await abrirCadastro(apiFalsa(rotas()))
    expect(await screen.findByRole('button', { name: 'Continuar com o Google' })).toBeOnTheScreen()
    expect(googleFalso.configurar).toHaveBeenCalledWith('web-client-id.apps')
  })

  it('sem o client id na API, o botão não aparece', async () => {
    await abrirCadastro(apiFalsa(rotas({ 'GET /api/v1/acesso/configuracao/': SEM_GOOGLE })))
    expect(screen.queryByRole('button', { name: 'Continuar com o Google' })).toBeNull()
  })

  it('sem o Google no aparelho, o botão não aparece', async () => {
    googleFalso.disponivel.mockResolvedValue(false)
    await abrirCadastro(apiFalsa(rotas()))
    await waitFor(() => expect(googleFalso.disponivel).toHaveBeenCalled())
    expect(screen.queryByRole('button', { name: 'Continuar com o Google' })).toBeNull()
  })

  it('a conta escolhida preenche o nome vazio e esconde o e-mail e o botão do Google', async () => {
    await abrirCadastro(apiFalsa(rotas()))
    await escolherContaGoogle()
    expect(screen.getByLabelText('Nome')).toHaveDisplayValue('Carla')
    expect(screen.queryByLabelText('E-mail')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Continuar com o Google' })).toBeNull()
  })

  it('o nome já digitado não é trocado pelo nome da conta', async () => {
    await abrirCadastro(apiFalsa(rotas()))
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Carla Convidada')
    await escolherContaGoogle()
    expect(screen.getByLabelText('Nome')).toHaveDisplayValue('Carla Convidada')
  })

  it('cadastro aceito: o corpo leva token, credencial, campos e aparelho, e o app abre Início', async () => {
    const api = apiFalsa(rotas({ [CADASTRO_GOOGLE]: respostaDeLogin(NOVO, 'cma_do_cadastro') }))
    await abrirCadastro(api)
    await escolherContaGoogle()
    await completarECadastrar()
    expect(await screen.findByText('Olá, Carla Convidada.')).toBeOnTheScreen()
    expect(screen).toHavePathname('/')
    expect(pedidosA(api, CADASTRO_GOOGLE)).toEqual([
      {
        rota: CADASTRO_GOOGLE,
        autorizacao: null,
        corpo: {
          token: 'abc123',
          credencial: 'credencial-do-google',
          nome: 'Carla',
          nome_de_usuario: 'carla',
          telefone: '11988887777',
          senha: 'senha-forte-123',
          aparelho: {
            plataforma: 'ANDROID',
            modelo: 'Pixel 8',
            instalacao_id: '0190a0b0-0000-4000-8000-0000000000d4',
          },
        },
      },
    ])
    expect(pedidosA(api, CADASTRO)).toHaveLength(0)
    expect(guardado.get('cm.token')).toBe('cma_do_cadastro')
    expect(googleFalso.desfazer).toHaveBeenCalledTimes(1)
    // As telas do fluxo saíram da pilha junto com a sessão aberta.
    await act(async () => router.navigate('/cadastro'))
    expect(screen.queryByRole('header', { name: 'Cadastro' })).toBeNull()
  })

  it('depois do cadastro aceito, o push é registrado como em qualquer entrada', async () => {
    definirNotificacoes({ permissao: 'concedida' })
    const api = apiFalsa(rotas({ [CADASTRO_GOOGLE]: respostaDeLogin(NOVO, 'cma_do_cadastro') }))
    await abrirCadastro(api)
    await escolherContaGoogle()
    await completarECadastrar()
    await screen.findByText('Olá, Carla Convidada.')
    await waitFor(() => expect(pedidosA(api, REGISTRO_DO_PUSH).length).toBeGreaterThan(0))
    expect(pedidosA(api, REGISTRO_DO_PUSH)[0]?.autorizacao).toBe('Bearer cma_do_cadastro')
  })

  it('conta que já existe: o texto, "Ir para a entrada", a escolha desfeita e o formulário', async () => {
    const api = apiFalsa(rotas({ [CADASTRO_GOOGLE]: erroDaApi(409, 'CONTA_JA_EXISTE') }))
    await abrirCadastro(api)
    await escolherContaGoogle()
    await completarECadastrar()
    expect(await screen.findByText(CONTA_JA_EXISTE)).toBeOnTheScreen()
    expect(googleFalso.desfazer).toHaveBeenCalledTimes(1)
    expect(guardado.has('cm.token')).toBe(false)
    expect(screen.queryByText(CONFIRMADA)).toBeNull()
    expect(screen.getByLabelText('E-mail')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Continuar com o Google' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Ir para a entrada' }))
    expect(await screen.findByLabelText('Nome de usuário ou e-mail')).toBeOnTheScreen()
    // O token do convite saiu da memória com o fluxo.
    await act(async () => router.push('/cadastro'))
    await waitFor(() => expect(screen).toHavePathname('/abrir-link'))
    expect(pedidosA(api, CONSULTA)).toHaveLength(1)
  })

  it('credencial recusada: o texto e "Continuar com o Google" de novo, com o e-mail de volta', async () => {
    await abrirCadastro(apiFalsa(rotas({ [CADASTRO_GOOGLE]: erroDaApi(401, 'GOOGLE_INVALIDO') })))
    await escolherContaGoogle()
    await completarECadastrar()
    expect(await screen.findByText(GOOGLE_INVALIDO)).toBeOnTheScreen()
    expect(googleFalso.desfazer).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Continuar com o Google' })).toBeOnTheScreen()
    expect(screen.getByLabelText('E-mail')).toBeOnTheScreen()
    expect(screen.getByLabelText('Senha')).toHaveDisplayValue('')
  })

  it('o convite que deixou de valer no envio mostra o convite inválido', async () => {
    await abrirCadastro(apiFalsa(rotas({ [CADASTRO_GOOGLE]: erroDaApi(404, 'CONVITE_INVALIDO') })))
    await escolherContaGoogle()
    await completarECadastrar()
    expect(await screen.findByText('Convite inválido ou expirado.')).toBeOnTheScreen()
    expect(googleFalso.desfazer).toHaveBeenCalledTimes(1)
    expect(screen.queryByLabelText('Nome')).toBeNull()
  })

  it('depois de uma recusa, a credencial não vale mais: o próximo envio é o cadastro com senha', async () => {
    const motivo = 'Este nome de usuário já está em uso.'
    const api = apiFalsa(
      rotas({
        [CADASTRO_GOOGLE]: erroDaApi(409, 'NOME_DE_USUARIO_EM_USO'),
        [CADASTRO]: () => json(201, { situacao: 'AGUARDANDO_VERIFICACAO' }),
      }),
    )
    await abrirCadastro(api)
    await escolherContaGoogle()
    await completarECadastrar()
    expect(await screen.findByText(motivo)).toBeOnTheScreen()
    expect(googleFalso.desfazer).toHaveBeenCalledTimes(1)
    await fireEvent.changeText(screen.getByLabelText('E-mail'), 'carla@example.org')
    await completarECadastrar()
    expect(await screen.findByRole('header', { name: 'Verifique seu e-mail' })).toBeOnTheScreen()
    expect(pedidosA(api, CADASTRO_GOOGLE)).toHaveLength(1)
    expect(JSON.stringify(pedidosA(api, CADASTRO))).not.toContain('credencial')
  })

  it('cancelar a escolha de conta não faz pedido nem mostra texto', async () => {
    googleFalso.entrar.mockResolvedValue({ tipo: 'cancelado' })
    const api = apiFalsa(rotas())
    await abrirCadastro(api)
    const antes = api.pedidos.length
    await fireEvent.press(await screen.findByRole('button', { name: 'Continuar com o Google' }))
    await waitFor(() => expect(googleFalso.entrar).toHaveBeenCalled())
    expect(api.pedidos.length).toBe(antes)
    expect(screen.queryByTestId('cadastro-erro')).toBeNull()
    expect(screen.queryByText(CONFIRMADA)).toBeNull()
    expect(screen.getByLabelText('E-mail')).toBeOnTheScreen()
  })

  it('o Google indisponível na escolha mostra o texto do catálogo', async () => {
    googleFalso.entrar.mockResolvedValue({ tipo: 'indisponivel' })
    await abrirCadastro(apiFalsa(rotas()))
    await fireEvent.press(await screen.findByRole('button', { name: 'Continuar com o Google' }))
    expect(await screen.findByText('Não foi possível usar o Google neste aparelho.')).toBeOnTheScreen()
  })

  it('sair da tela com a conta escolhida e sem enviar desfaz a escolha, sem pedido', async () => {
    const api = apiFalsa(rotas())
    await abrirCadastro(api)
    await escolherContaGoogle()
    expect(googleFalso.desfazer).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    await waitFor(() => expect(screen).toHavePathname('/abrir-link'))
    expect(googleFalso.desfazer).toHaveBeenCalledTimes(1)
    expect(pedidosA(api, CADASTRO_GOOGLE)).toHaveLength(0)
  })

  it('sair da tela sem conta escolhida não chama o Google', async () => {
    await abrirCadastro(apiFalsa(rotas()))
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    await waitFor(() => expect(screen).toHavePathname('/abrir-link'))
    expect(googleFalso.desfazer).not.toHaveBeenCalled()
  })
})
