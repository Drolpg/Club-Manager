// O texto do app é o do dia em que a versão foi gerada; o do site muda sem instalar nada (RF-204).
import { fireEvent, screen } from '@testing-library/react-native'

import { apiFalsa, json, semConteudo } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { apiDoPainel, painelCompleto } from '@/test/painelFalso'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000/', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const PAGINA = 'http://localhost:8000/privacidade'
const abrir = jest.fn<Promise<boolean>, [string]>()

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  abrir.mockReset().mockResolvedValue(true)
  Object.assign(jest.requireMock('expo-linking'), { openURL: (url: string) => abrir(url) })
})

afterEach(() => {
  jest.restoreAllMocks()
})

const verNoSite = async () =>
  fireEvent.press(await screen.findByRole('button', { name: 'Ver a privacidade no site' }))

it('no cadastro, abre a página do endereço do build, sem o token do convite', async () => {
  await abrirApp(
    apiFalsa({
      'GET /api/v1/marca/': marcaDoClube(),
      'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
      'POST /api/v1/acesso/app/convites/consultar/': semConteudo,
    }),
  )
  await fireEvent.press(await screen.findByRole('button', { name: 'Tenho um convite ou um link' }))
  await fireEvent.changeText(await screen.findByLabelText('Link'), 'https://clube.org/convite/tok-1')
  await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }))
  await fireEvent.changeText(await screen.findByLabelText('Nome'), 'Carla')

  await verNoSite()

  expect(abrir.mock.calls).toEqual([[PAGINA]])
  expect(screen.getByLabelText('Nome')).toHaveDisplayValue('Carla')
})

it('em "Mais", abre a mesma página e, se o navegador falhar, diz onde ela fica', async () => {
  guardado.set('cm.token', 'cma_guardado')
  abrir.mockRejectedValueOnce(new Error('sem navegador'))
  await abrirApp(apiDoPainel(painelCompleto()))
  await fireEvent.press(await screen.findByRole('tab', { name: 'Mais' }))

  await verNoSite()
  expect(await screen.findByRole('alert')).toHaveTextContent(/“Privacidade” fica na tela de entrar/)
  await verNoSite()

  expect(abrir.mock.calls).toEqual([[PAGINA], [PAGINA]])
  expect(screen.queryByText(/Não foi possível abrir o navegador/)).toBeNull()
})
