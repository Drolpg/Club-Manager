import { fireEvent, screen, waitFor } from '@testing-library/react-native'

import { apiFalsa, json, semConteudo, sessaoAtual } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { caixaFalsa, notificacao } from '@/test/caixaFalsa'
import { marcaDoClube } from '@/test/marcaFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
// A fronteira real, num build sem o arquivo do Firebase: carregar a biblioteca seria um erro.
jest.mock('expo-notifications', () => {
  throw new Error('a biblioteca de notificações não pode ser carregada sem o Firebase no build')
})

beforeEach(() => {
  limparArmazenamento()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

describe('build sem o Firebase', () => {
  it('sem cartão, sem token, com a frase de indisponível em Mais, e a caixa funciona', async () => {
    const aviso = notificacao({ titulo: 'Papel de administrador' })
    const api = apiFalsa({
      'GET /api/v1/marca/': marcaDoClube(),
      'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
      'GET /api/v1/acesso/app/sessao/': sessaoAtual(),
      'DELETE /api/v1/acesso/app/sessao/': semConteudo,
      'GET /api/v1/notificacoes/preferencias/': () =>
        json(200, { aviso_na_tela: true, email_informativos: true, push: true }),
      ...caixaFalsa([aviso]).rotas,
    })
    await abrirApp(api)
    await screen.findByText(/^Olá/)
    expect(screen.queryByText('Ative as notificações')).toBeNull()
    await fireEvent.press(screen.getByRole('tab', { name: 'Mais' }))
    expect(await screen.findByText('O push não está disponível nesta versão do app.')).toBeOnTheScreen()
    expect(await screen.findByRole('switch', { name: 'Push no celular' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('tab', { name: /^Notificações/ }))
    expect(await screen.findByText('Papel de administrador')).toBeOnTheScreen()
    await waitFor(() => expect(api.pedidos.some((pedido) => pedido.rota.endsWith('/aparelhos/'))).toBe(false))
  })
})
