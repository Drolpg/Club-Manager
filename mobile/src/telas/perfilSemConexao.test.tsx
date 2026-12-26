import { act, fireEvent, screen } from '@testing-library/react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  apiDoPerfil,
  cobrancaDoPerfil,
  eventoDoPerfil,
  MEU_ACESSO,
  PERFIL,
  perfil,
} from '@/test/painelFalso'
import { definirRede } from '@/test/redeFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
  definirRede(true)
})

describe('perfil sem conexão (RF-171)', () => {
  it('o carregado continua, com as páginas e "Tentar de novo" bloqueados', async () => {
    const cobrancas = { itens: [cobrancaDoPerfil(1)], tem_mais: true }
    const eventos = { itens: [eventoDoPerfil(1)], tem_mais: true }
    await abrirApp(
      apiDoPerfil({
        [PERFIL]: () => json(200, perfil({ cobrancas, eventos })),
        [MEU_ACESSO]: erroDaApi(500, 'ERRO_INTERNO', 'Sem as permissões.'),
      }),
    )
    await fireEvent.press(await screen.findByRole('tab', { name: 'Mais' }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Meu perfil' }))
    await screen.findByText('Mensalidade 1')
    await screen.findByText('Sem as permissões.')

    await act(async () => definirRede(false))

    expect(screen.getByText('Mensalidade 1')).toBeOnTheScreen()
    expect(screen.getByText('Evento 1')).toBeOnTheScreen()
    for (const nome of ['Carregar mais cobranças', 'Carregar mais eventos', 'Tentar de novo']) {
      expect(screen.getByRole('button', { name: nome })).toBeDisabled()
    }
    expect(screen.getByRole('button', { name: 'Abrir cobrança' })).toBeEnabled()
  })
})
