import { fireEvent, screen } from '@testing-library/react-native'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  apiDoPerfil,
  eventoDoPerfil,
  EVENTOS_DO_PERFIL,
  idNumerado,
  paginaSeguinte,
  PERFIL,
  perfil,
} from '@/test/painelFalso'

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

function comEventos(temMais: boolean) {
  const itens = [
    eventoDoPerfil(1),
    eventoDoPerfil(2, { papel: 'PRESENCA', resposta: 'NAO_VOU', situacao: 'REALIZADO' }),
    eventoDoPerfil(3, { papel: 'PROPONENTE_E_PRESENCA', resposta: 'VOU' }),
  ]
  return () => json(200, perfil({ eventos: { itens, tem_mais: temMais } }))
}

describe('eventos relacionados no perfil (RF-167, RF-100)', () => {
  it('mostra data, local, situação, papel e resposta, e abre o evento', async () => {
    const api = apiDoPerfil({ [PERFIL]: comEventos(false) })
    await abrirPerfil(api)

    await screen.findByRole('header', { name: 'Eventos relacionados' })
    for (const texto of [
      '28/12/2026 19:30 · Sede · Publicado · Propôs',
      '28/12/2026 19:30 · Sede · Realizado · Respondeu à presença (Não vou)',
      '28/12/2026 19:30 · Sede · Publicado · Propôs e respondeu à presença (Vou)',
    ]) {
      expect(screen.getByText(texto)).toBeOnTheScreen()
    }
    expect(screen.queryByRole('button', { name: 'Carregar mais eventos' })).toBeNull()

    await fireEvent.press(screen.getByRole('button', { name: /^Evento 2,/ }))

    const detalhe = `GET /api/v1/eventos/${idNumerado(102)}/`
    expect(api.pedidos.map((pedido) => pedido.rota)).toContain(detalhe)
  })

  it('carrega mais a partir do último mostrado', async () => {
    const segunda = paginaSeguinte([eventoDoPerfil(4)])
    const api = apiDoPerfil({ [PERFIL]: comEventos(true), [EVENTOS_DO_PERFIL]: segunda.responder })
    await abrirPerfil(api)

    await fireEvent.press(await screen.findByRole('button', { name: 'Carregar mais eventos' }))

    expect(await screen.findByText('Evento 4')).toBeOnTheScreen()
    expect(segunda.consultas).toEqual([`?antes=${idNumerado(103)}&limite=10`])
    expect(screen.queryByRole('button', { name: 'Carregar mais eventos' })).toBeNull()
  })
})
