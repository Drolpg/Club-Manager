import { fireEvent, screen } from '@testing-library/react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { apiDoPerfil, dadosDoPerfil, PERFIL, perfil } from '@/test/painelFalso'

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

describe('cadastro no perfil (RF-167, RF-100)', () => {
  it('mostra situação, cargo, setores e a data, sem repetir o que está em "Mais"', async () => {
    await abrirPerfil(apiDoPerfil())

    for (const texto of [
      'Situação: Ativo',
      'Cargo: Tesouraria',
      'Setores: Base, Eventos',
      'Cadastro em 05/10/2026 14:30',
    ]) {
      expect(await screen.findByText(texto)).toBeOnTheScreen()
    }
    for (const texto of [/Nome Só do Perfil/, /usuario-so-do-perfil/, /so-do-perfil@/, /11900000000/]) {
      expect(screen.queryByText(texto)).toBeNull()
    }
    expect(screen.queryByText(/admin/i)).toBeNull()
  })

  it('sem cargo nem setores e desativado, não há linha de setores', async () => {
    const dados = dadosDoPerfil({ ativo: false, cargo: null, setores: [] })
    await abrirPerfil(apiDoPerfil({ [PERFIL]: () => json(200, perfil({ dados })) }))

    expect(await screen.findByText('Situação: Desativado')).toBeOnTheScreen()
    expect(screen.getByText('Sem cargo')).toBeOnTheScreen()
    expect(screen.queryByText(/Setores/)).toBeNull()
  })

  it('o erro fica no lugar do cadastro, e "Tentar de novo" consulta outra vez', async () => {
    const api = apiDoPerfil({ [PERFIL]: erroDaApi(500, 'ERRO_INTERNO', 'Falhou no servidor.') })
    await abrirPerfil(api)

    expect(await screen.findByText('Falhou no servidor.')).toBeOnTheScreen()
    expect(screen.queryByRole('header', { name: 'Cadastro' })).toBeNull()
    expect(await screen.findByText('Aprovar gastos')).toBeOnTheScreen()

    api.rotas[PERFIL] = () => json(200, perfil())
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))

    expect(await screen.findByText('Cargo: Tesouraria')).toBeOnTheScreen()
    expect(screen.queryByText('Falhou no servidor.')).toBeNull()
  })
})
