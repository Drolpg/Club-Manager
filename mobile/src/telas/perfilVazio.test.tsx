import { fireEvent, screen } from '@testing-library/react-native'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { apiDoPerfil, dadosDoPerfil, MEU_ACESSO, meuAcesso, PERFIL, perfil } from '@/test/painelFalso'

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

describe('perfil de quem não tem cargo nem lançamento (RF-167)', () => {
  it('diz o que não há em cada seção, sem erro', async () => {
    const dados = dadosDoPerfil({ cargo: null, setores: [] })
    await abrirApp(
      apiDoPerfil({
        [PERFIL]: () => json(200, perfil({ dados })),
        [MEU_ACESSO]: () => json(200, meuAcesso()),
      }),
    )
    await fireEvent.press(await screen.findByRole('tab', { name: 'Mais' }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Meu perfil' }))

    for (const texto of [
      'Sem cargo',
      'Nenhuma permissão concedida ainda.',
      'Nenhuma cobrança.',
      'Nenhum evento.',
    ]) {
      expect(await screen.findByText(texto)).toBeOnTheScreen()
    }
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).toBeNull()
  })
  it('uma seção vazia não deixa uma divisória solta embaixo do texto', async () => {
    await abrirApp(apiDoPerfil({ [PERFIL]: () => json(200, perfil({ dados: dadosDoPerfil() })) }))
    await fireEvent.press(await screen.findByRole('tab', { name: 'Mais' }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Meu perfil' }))
    await screen.findByText('Nenhuma cobrança.')

    for (const secao of ['perfil-cobrancas', 'perfil-eventos']) {
      expect(screen.getByTestId(secao).children).toHaveLength(1)
    }
  })
})
