import { act, fireEvent, screen } from '@testing-library/react-native'

import { destinoDoItem } from '@/notificacoes/destino'
import { erroDaApi, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { caixaFalsa, notificacao } from '@/test/caixaFalsa'
import {
  apiDoFeed,
  DETALHE_DO_COMUNICADO,
  detalheDoComunicado,
  ID_DO_COMUNICADO,
} from '@/test/comunicadosFalsos'
import { limparNotificacoes, tocarNoAviso } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const AVISO_COMUNICADO = notificacao({
  titulo: 'Novo comunicado',
  item_tipo: 'comunicado',
  item_id: ID_DO_COMUNICADO,
})
const AVISO_COMENTARIO = notificacao({
  titulo: 'Novo comentário',
  item_tipo: 'comunicado',
  item_id: ID_DO_COMUNICADO,
})

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

function criarApi(detalhe: () => Response = () => json(200, detalheDoComunicado())) {
  return apiDoFeed(['ver_feed'], {
    ...caixaFalsa([AVISO_COMUNICADO, AVISO_COMENTARIO]).rotas,
    [DETALHE_DO_COMUNICADO]: detalhe,
  })
}

async function abrirPelaCaixa(titulo: string, api = criarApi()) {
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  await fireEvent.press(screen.getByRole('tab', { name: /^Avisos/ }))
  await fireEvent.press(await screen.findByText(titulo))
}

describe('destino do comunicado (RF-160)', () => {
  it('na caixa, a notificação de comunicado abre o detalhe e o Voltar retorna à caixa', async () => {
    await abrirPelaCaixa('Novo comunicado')

    expect(await screen.findByRole('header', { name: 'Assembleia de dezembro' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('button', { name: 'Marcar todas como lidas' })).toBeOnTheScreen()
  })

  it('a notificação de comentário novo também abre o detalhe do comunicado', async () => {
    await abrirPelaCaixa('Novo comentário')

    expect(await screen.findByRole('header', { name: 'Assembleia de dezembro' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('button', { name: 'Marcar todas como lidas' })).toBeOnTheScreen()
  })

  it('o toque no push abre o detalhe e o Voltar retorna à caixa', async () => {
    await abrirApp(criarApi())
    await screen.findByText(/^Olá/)
    await act(async () => tocarNoAviso(AVISO_COMUNICADO.id))

    expect(await screen.findByRole('header', { name: 'Assembleia de dezembro' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('button', { name: 'Marcar todas como lidas' })).toBeOnTheScreen()
  })

  it('um comunicado recusado mostra "Não encontrado."', async () => {
    await abrirPelaCaixa('Novo comunicado', criarApi(erroDaApi(404, 'NOT_FOUND')))

    expect(await screen.findByText(/^Não encontrado\. Volte/)).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('button', { name: 'Marcar todas como lidas' })).toBeOnTheScreen()
  })

  it('leva comunicado ao detalhe pelo ponto único de destino', () => {
    expect(destinoDoItem('comunicado', ID_DO_COMUNICADO)).toEqual({
      pathname: '/comunicado/[id]',
      params: { id: ID_DO_COMUNICADO },
    })
  })
})
