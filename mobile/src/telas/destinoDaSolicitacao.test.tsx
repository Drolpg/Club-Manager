import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import {
  ACOES,
  apiDasAprovacoes,
  DETALHE,
  detalhe,
  HISTORICO,
  ID_DA_SOLICITACAO,
  versao,
} from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { caixaFalsa, notificacao } from '@/test/caixaFalsa'
import { limparNotificacoes, tocarNoAviso } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

// O tipo de item que a API grava nas notificações de uma solicitação.
const DA_SOLICITACAO = notificacao({
  titulo: 'Solicitação para decidir',
  item_tipo: 'solicitacao',
  item_id: ID_DA_SOLICITACAO,
})
const DE_OUTRO_TIPO = notificacao({ titulo: 'Papel de administrador' })

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

function api(extras = {}) {
  return apiDasAprovacoes({
    ...caixaFalsa([DA_SOLICITACAO, DE_OUTRO_TIPO]).rotas,
    [DETALHE]: () => json(200, detalhe({ versoes: [versao({ resumo: 'Bolas de treino' })] })),
    [HISTORICO]: () => json(200, []),
    ...extras,
  })
}

async function abrirCaixa(falsa: ReturnType<typeof api>) {
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await fireEvent.press(screen.getByRole('tab', { name: /^Avisos/ }))
}

describe('a solicitação aberta pela notificação', () => {
  it('na caixa, o toque lê a notificação e abre o detalhe; voltar leva à caixa', async () => {
    const falsa = api()
    await abrirCaixa(falsa)
    await fireEvent.press(await screen.findByText('Solicitação para decidir'))
    expect(await screen.findByRole('header', { name: 'Bolas de treino' })).toBeOnTheScreen()
    const leitura = `POST /api/v1/notificacoes/${DA_SOLICITACAO.id}/ler/`
    expect(falsa.pedidos.some((pedido) => pedido.rota === leitura)).toBe(true)
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('button', { name: 'Marcar todas como lidas' })).toBeOnTheScreen()
  })

  it('um tipo que o app não conhece fica na notificação aberta, sem dizer que falta algo', async () => {
    await abrirCaixa(api())
    await fireEvent.press(await screen.findByText('Papel de administrador'))
    expect(await screen.findByText(DE_OUTRO_TIPO.texto)).toBeOnTheScreen()
    expect(screen.queryByText(/ainda não abre/)).toBeNull()
  })

  it('o toque no push abre o detalhe, e voltar leva à caixa', async () => {
    const falsa = api()
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    await act(async () => tocarNoAviso(DA_SOLICITACAO.id))
    expect(await screen.findByRole('header', { name: 'Bolas de treino' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('button', { name: 'Marcar todas como lidas' })).toBeOnTheScreen()
  })

  it('com a aba escondida, o destino ainda abre a rota, e a API decide', async () => {
    const falsa = api({
      [ACOES]: () => json(200, { acoes: [] }),
      [DETALHE]: erroDaApi(403, 'PERMISSION_DENIED'),
    })
    await abrirCaixa(falsa)
    await waitFor(() => expect(screen.queryByRole('tab', { name: 'Aprovações' })).toBeNull())
    await fireEvent.press(await screen.findByText('Solicitação para decidir'))
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'Solicitação' })).toBeOnTheScreen()
  })
})
