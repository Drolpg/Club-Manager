import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { Alert } from 'react-native'

import {
  apiFalsa,
  erroDaApi,
  json,
  respostaDeLogin,
  semConteudo,
  sessaoAtual,
  USUARIO_A,
  type Responder,
} from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'
import { definirRede } from '@/test/redeFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '0.1.0' } } }))
jest.mock('expo-device', () => ({ modelName: 'Pixel 8' }))
jest.mock('expo-crypto', () => ({ randomUUID: () => '0190a0b0-0000-4000-8000-0000000000d4' }))

const PERFIL = 'GET /api/v1/relatorios/perfil/'
const TROCA = 'POST /api/v1/acesso/telefone/'
const GENERICO = 'Algo deu errado. Tente de novo.'
const SEM_SERVIDOR = 'Não foi possível falar com o servidor. Confira a sua conexão.'
const NUMERO = '(11) 98888-7777'
const AUTORIZACAO = 'Bearer cma_guardado'

function perfil(telefone = NUMERO) {
  return () =>
    json(200, {
      dados: {
        id: USUARIO_A.id,
        nome: USUARIO_A.nome,
        nome_de_usuario: USUARIO_A.nome_de_usuario,
        email: USUARIO_A.email,
        telefone,
        ativo: true,
        admin: false,
        cadastrado_em: '2026-12-01T12:00:00Z',
        cargo: null,
        setores: [],
      },
      cobrancas: { itens: [], total: 0 },
      eventos: { itens: [], total: 0 },
    })
}

function rotas(extra: Record<string, Responder> = {}) {
  return {
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
    'GET /api/v1/acesso/app/sessao/': sessaoAtual(),
    'DELETE /api/v1/acesso/app/sessao/': semConteudo,
    [PERFIL]: perfil(),
    ...extra,
  }
}

beforeEach(() => {
  limparArmazenamento()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrirMais(api: ReturnType<typeof apiFalsa>) {
  await abrirApp(api)
  await fireEvent.press(await screen.findByRole('tab', { name: 'Mais' }))
  await screen.findByText('Conta')
  return api
}

function pedidosA(api: ReturnType<typeof apiFalsa>, rota: string) {
  return api.pedidos.filter((pedido) => pedido.rota === rota)
}

// Os motivos de um campo ficam no mesmo grupo do campo.
function grupoDoCampo(rotulo: string) {
  return within(screen.getByLabelText(rotulo).parent!.parent!)
}

async function trocarPara(numero: string) {
  await fireEvent.press(screen.getByRole('button', { name: 'Trocar telefone' }))
  await fireEvent.changeText(await screen.findByLabelText('Telefone'), numero)
  await fireEvent.press(screen.getByRole('button', { name: 'Salvar telefone' }))
}

describe('telefone em "Mais"', () => {
  it('mostra o telefone lido do perfil, com o token de acesso', async () => {
    const api = await abrirMais(apiFalsa(rotas()))
    expect(await screen.findByText(NUMERO)).toBeOnTheScreen()
    expect(screen.getByText('Telefone')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Trocar telefone' })).toBeOnTheScreen()
    expect(pedidosA(api, PERFIL)).toEqual([{ rota: PERFIL, autorizacao: AUTORIZACAO, corpo: null }])
  })

  it('falha do perfil mostra o texto e "Tentar de novo", que pede de novo', async () => {
    let falhar = true
    const api = apiFalsa(rotas({ [PERFIL]: () => (falhar ? json(500, {}) : perfil()()) }))
    await abrirMais(api)
    expect(await screen.findByText(GENERICO)).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Trocar telefone' })).toBeOnTheScreen()
    falhar = false
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText(NUMERO)).toBeOnTheScreen()
    expect(screen.queryByText(GENERICO)).toBeNull()
    expect(pedidosA(api, PERFIL)).toHaveLength(2)
  })

  it('"Trocar telefone" abre o campo com o número atual, "Salvar telefone" e "Cancelar"', async () => {
    const api = await abrirMais(apiFalsa(rotas()))
    await screen.findByText(NUMERO)
    await fireEvent.press(screen.getByRole('button', { name: 'Trocar telefone' }))
    expect(screen.getByLabelText('Telefone')).toHaveDisplayValue(NUMERO)
    expect(screen.getByRole('button', { name: 'Salvar telefone' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByLabelText('Telefone')).toBeNull()
    expect(screen.getByText(NUMERO)).toBeOnTheScreen()
    expect(pedidosA(api, TROCA)).toHaveLength(0)
  })

  it('envia só o telefone, com o token de acesso, e mostra o número que a API devolve', async () => {
    const api = apiFalsa(rotas({ [TROCA]: () => json(200, { telefone: '+5521977776666' }) }))
    await abrirMais(api)
    await screen.findByText(NUMERO)
    await trocarPara('(21) 97777-6666')
    expect(await screen.findByText('Telefone atualizado.')).toBeOnTheScreen()
    expect(screen.getByText('+5521977776666')).toBeOnTheScreen()
    expect(screen.queryByText(NUMERO)).toBeNull()
    expect(screen.queryByLabelText('Telefone')).toBeNull()
    expect(pedidosA(api, TROCA)).toEqual([
      { rota: TROCA, autorizacao: AUTORIZACAO, corpo: { telefone: '(21) 97777-6666' } },
    ])
    // O número trocado vale para o perfil em memória, sem outra leitura.
    expect(pedidosA(api, PERFIL)).toHaveLength(1)
  })

  it('telefone recusado: o motivo da API no campo, e o número digitado continua', async () => {
    const motivo = 'Informe um telefone com 8 a 15 dígitos.'
    const erro = erroDaApi(400, 'VALIDATION_ERROR', 'x', { telefone: [motivo] })
    await abrirMais(apiFalsa(rotas({ [TROCA]: erro })))
    await screen.findByText(NUMERO)
    await trocarPara('123')
    expect(await grupoDoCampo('Telefone').findByText(motivo)).toBeOnTheScreen()
    expect(screen.getByText('Confira os campos destacados.')).toBeOnTheScreen()
    expect(screen.getByLabelText('Telefone')).toHaveDisplayValue('123')
    expect(screen.queryByText('Telefone atualizado.')).toBeNull()
  })

  it('outra falha da troca mostra o texto do catálogo abaixo do campo', async () => {
    const falha = () => Promise.reject(new TypeError('Network request failed'))
    await abrirMais(apiFalsa(rotas({ [TROCA]: falha })))
    await screen.findByText(NUMERO)
    await trocarPara('(21) 97777-6666')
    expect(await screen.findByText(SEM_SERVIDOR)).toBeOnTheScreen()
    expect(screen.getByLabelText('Telefone')).toHaveDisplayValue('(21) 97777-6666')
  })

  it('com o perfil que falhou, o campo abre vazio e a troca mostra o número devolvido', async () => {
    const api = apiFalsa(
      rotas({ [PERFIL]: () => json(500, {}), [TROCA]: () => json(200, { telefone: '+5521977776666' }) }),
    )
    await abrirMais(api)
    await screen.findByText(GENERICO)
    await fireEvent.press(screen.getByRole('button', { name: 'Trocar telefone' }))
    expect(screen.getByLabelText('Telefone')).toHaveDisplayValue('')
    await fireEvent.changeText(screen.getByLabelText('Telefone'), '(21) 97777-6666')
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar telefone' }))
    expect(await screen.findByText('Telefone atualizado.')).toBeOnTheScreen()
    expect(screen.getByText('+5521977776666')).toBeOnTheScreen()
  })

  it('sem rede, "Salvar telefone" fica bloqueado e o número digitado continua', async () => {
    await abrirMais(apiFalsa(rotas()))
    await screen.findByText(NUMERO)
    await fireEvent.press(screen.getByRole('button', { name: 'Trocar telefone' }))
    await fireEvent.changeText(screen.getByLabelText('Telefone'), '(21) 97777-6666')
    await act(async () => definirRede(false))
    expect(screen.getByRole('button', { name: 'Salvar telefone' })).toBeDisabled()
    expect(screen.getByLabelText('Telefone')).toHaveDisplayValue('(21) 97777-6666')
    await act(async () => definirRede(true))
    expect(screen.getByRole('button', { name: 'Salvar telefone' })).toBeEnabled()
  })

  it('401 na troca encerra a sessão e volta à entrada com o aviso', async () => {
    await abrirMais(apiFalsa(rotas({ [TROCA]: erroDaApi(401, 'NOT_AUTHENTICATED') })))
    await screen.findByText(NUMERO)
    await trocarPara('(21) 97777-6666')
    expect(await screen.findByText('Sua sessão terminou. Entre de novo.')).toBeOnTheScreen()
    expect(screen.getByLabelText('Nome de usuário ou e-mail')).toBeOnTheScreen()
    expect(guardado.has('cm.token')).toBe(false)
  })

  it('sair apaga o perfil da memória: uma nova entrada pede o perfil de novo', async () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
    const api = apiFalsa(rotas({ 'POST /api/v1/acesso/app/sessao/': respostaDeLogin() }))
    await abrirMais(api)
    await screen.findByText(NUMERO)
    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }))
    await act(async () => alerta.mock.calls[0]?.[2]?.[1]?.onPress?.())
    await fireEvent.changeText(await screen.findByLabelText('Nome de usuário ou e-mail'), 'ana')
    await fireEvent.changeText(screen.getByLabelText('Senha'), 'senha-secreta')
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }))
    await fireEvent.press(await screen.findByRole('tab', { name: 'Mais' }))
    expect(await screen.findByText(NUMERO)).toBeOnTheScreen()
    await waitFor(() => expect(pedidosA(api, PERFIL)).toHaveLength(2))
  })
})
