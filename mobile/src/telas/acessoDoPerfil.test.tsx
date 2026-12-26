import { fireEvent, screen } from '@testing-library/react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { apiDoPerfil, MEU_ACESSO, meuAcesso } from '@/test/painelFalso'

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
})

async function abrirPerfil(api: ReturnType<typeof apiDoPerfil>) {
  await abrirApp(api)
  await fireEvent.press(await screen.findByRole('tab', { name: 'Mais' }))
  await fireEvent.press(await screen.findByRole('button', { name: 'Meu perfil' }))
  await screen.findByRole('header', { name: 'Meu perfil' })
}

describe('"Meu acesso" no perfil (RF-167)', () => {
  it('lista as permissões pelo nome, na ordem da API, sem o código', async () => {
    const acesso = meuAcesso('Validar pagamentos', 'Aprovar gastos')
    await abrirPerfil(apiDoPerfil({ [MEU_ACESSO]: () => json(200, acesso) }))

    await screen.findByText('Validar pagamentos')
    const nomes = screen.getAllByTestId('acesso-permissao').map((no) => no.props.children)
    expect(nomes).toEqual(['Validar pagamentos', 'Aprovar gastos'])
    expect(screen.queryByText(/codigo\.oculto/)).toBeNull()
  })

  it('sem permissão nenhuma, diz isso', async () => {
    await abrirPerfil(apiDoPerfil({ [MEU_ACESSO]: () => json(200, meuAcesso()) }))

    expect(await screen.findByText('Nenhuma permissão concedida ainda.')).toBeOnTheScreen()
  })

  it('falha sozinho, com o próprio "Tentar de novo"', async () => {
    const api = apiDoPerfil({ [MEU_ACESSO]: erroDaApi(500, 'ERRO_INTERNO', 'Sem as permissões.') })
    await abrirPerfil(api)

    expect(await screen.findByText('Sem as permissões.')).toBeOnTheScreen()
    expect(await screen.findByText('Cargo: Tesouraria')).toBeOnTheScreen()

    api.rotas[MEU_ACESSO] = () => json(200, meuAcesso('Aprovar gastos'))
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))

    expect(await screen.findByText('Aprovar gastos')).toBeOnTheScreen()
  })
})
