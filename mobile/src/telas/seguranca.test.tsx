import { fireEvent, screen } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { apiFalsa, erroDaApi, json, respostaDeLogin, semConteudo } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { armazenamentoSeguroFalso, guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { googleFalso } from '@/test/googleFalso'
import { marcaDoClube } from '@/test/marcaFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)

const SEGREDOS = /senha-secreta|cma_token_novo|credencial-do-google/

beforeEach(() => {
  limparArmazenamento()
  googleFalso.disponivel.mockResolvedValue(true)
  googleFalso.desfazer.mockResolvedValue(undefined)
})

function espiarConsole() {
  const metodos = ['log', 'info', 'warn', 'error', 'debug'] as const
  return metodos.map((metodo) => jest.spyOn(console, metodo))
}

function textoDosEspioes(espioes: jest.SpyInstance[]): string {
  return JSON.stringify(espioes.flatMap((espiao) => espiao.mock.calls))
}

afterEach(() => {
  jest.restoreAllMocks()
})

describe('segurança do app', () => {
  it('entrar e sair não deixam segredo em log, e o aparelho só guarda as chaves permitidas', async () => {
    const espioes = espiarConsole()
    jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, botoes) => void botoes?.[1]?.onPress?.())
    googleFalso.entrar.mockResolvedValue({ tipo: 'credencial', credencial: 'credencial-do-google' })
    const api = apiFalsa({
      'GET /api/v1/marca/': marcaDoClube(),
      'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: 'web-client-id.apps' }),
      'POST /api/v1/acesso/app/sessao/': respostaDeLogin(),
      'POST /api/v1/acesso/app/sessao/google/': respostaDeLogin(),
      'DELETE /api/v1/acesso/app/sessao/': semConteudo,
      'GET /api/v1/acesso/app/sessao/': erroDaApi(401, 'NOT_AUTHENTICATED'),
    })
    await abrirApp(api)
    await fireEvent.changeText(await screen.findByLabelText('Nome de usuário ou e-mail'), 'ana')
    await fireEvent.changeText(screen.getByLabelText('Senha'), 'senha-secreta')
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }))
    await fireEvent.press(await screen.findByRole('tab', { name: 'Mais' }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Sair' }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Entrar com o Google' }))
    await screen.findByText('Olá, Ana Diretora.')
    expect(textoDosEspioes(espioes)).not.toMatch(SEGREDOS)
    const chaves = new Set(armazenamentoSeguroFalso.setItemAsync.mock.calls.map(([chave]) => chave))
    const permitidas = ['cm.token', 'cm.instalacao', 'cm.tema', 'cm.encerramento']
    expect([...chaves].every((chave) => permitidas.includes(chave))).toBe(true)
    expect(api.pedidos.some((pedido) => /\?.*(token|senha|credencial)/.test(pedido.rota))).toBe(false)
    // O encerramento pendente não sobra depois da saída e do login seguinte.
    expect(guardado.has('cm.encerramento')).toBe(false)
  })
})
