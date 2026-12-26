import { act, fireEvent, screen } from '@testing-library/react-native'

import { erroDaApi } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { apiDoPerfil, MEU_ACESSO } from '@/test/painelFalso'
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

const SEM_PERFIL = 'O perfil aparece quando a conexão voltar.'

async function abrirMeuPerfil() {
  await fireEvent.press(await screen.findByRole('button', { name: 'Meu perfil' }))
}

async function irParaMais() {
  await fireEvent.press(await screen.findByRole('tab', { name: 'Mais' }))
}

describe('perfil sem conexão e sem nada carregado (RF-171)', () => {
  it('avisa sem erro nem título solto e consulta quando a rede volta', async () => {
    definirRede(false)
    await abrirApp(apiDoPerfil())
    await irParaMais()
    await abrirMeuPerfil()

    expect(await screen.findByText(SEM_PERFIL)).toBeOnTheScreen()
    expect(screen.queryByText('Meu acesso')).toBeNull()
    expect(screen.queryByText(/Não foi possível/)).toBeNull()
    expect(screen.queryByText('Carregando')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).toBeNull()

    await act(async () => definirRede(true))

    expect(await screen.findByText('Cadastro')).toBeOnTheScreen()
    expect(await screen.findByText('Meu acesso')).toBeOnTheScreen()
    expect(screen.queryByText(SEM_PERFIL)).toBeNull()
  })

  it('com o perfil carregado e sem as permissões, "Meu acesso" não fica só com o título', async () => {
    await abrirApp(apiDoPerfil({ [MEU_ACESSO]: erroDaApi(500, 'ERRO_INTERNO', 'Sem as permissões.') }))
    await irParaMais()
    await abrirMeuPerfil()
    await screen.findByText('Sem as permissões.')
    await fireEvent.press(screen.getByTestId('perfil-voltar'))

    await act(async () => definirRede(false))
    await abrirMeuPerfil()

    expect(await screen.findByText('Cadastro')).toBeOnTheScreen()
    expect(screen.queryByText('Meu acesso')).toBeNull()
    expect(screen.queryByText(SEM_PERFIL)).toBeNull()
  })
})
