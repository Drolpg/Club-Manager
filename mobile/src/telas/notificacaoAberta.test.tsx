import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { destinoDoItem } from '@/notificacoes/destino'
import { apiFalsa, erroDaApi, json, semConteudo, sessaoAtual, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { caixaFalsa, notificacao, type ItemDaCaixa } from '@/test/caixaFalsa'
import { marcaDoClube } from '@/test/marcaFalsa'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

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

function apiComCaixa(itens: ItemDaCaixa[], extras: Record<string, Responder> = {}) {
  return apiFalsa({
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
    'GET /api/v1/acesso/app/sessao/': sessaoAtual(),
    'DELETE /api/v1/acesso/app/sessao/': semConteudo,
    ...caixaFalsa(itens).rotas,
    ...extras,
  })
}

async function abrirPelaCaixa(api: ReturnType<typeof apiFalsa>, titulo: string) {
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  await fireEvent.press(screen.getByRole('tab', { name: /^Notificações/ }))
  await fireEvent.press(await screen.findByText(titulo))
}

describe('notificação aberta', () => {
  it('a falha ao abrir mostra o texto do código, e "Voltar" leva de novo à caixa', async () => {
    const item = notificacao({ titulo: 'Uma notificação' })
    const api = apiComCaixa([item], {
      [`POST /api/v1/notificacoes/${item.id}/ler/`]: erroDaApi(400, 'MUITAS_TENTATIVAS'),
    })
    await abrirPelaCaixa(api, 'Uma notificação')
    expect(
      await screen.findByText('Muitas tentativas. Espere alguns minutos e tente de novo.'),
    ).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('button', { name: 'Marcar todas como lidas' })).toBeOnTheScreen()
  })

  it('vinda da caixa, a que não existe mais mostra o texto genérico e atualiza a lista', async () => {
    const item = notificacao({ titulo: 'Sumiu' })
    const api = apiComCaixa([item], {
      [`POST /api/v1/notificacoes/${item.id}/ler/`]: erroDaApi(404, 'NOT_FOUND', 'Não encontrada.'),
    })
    await abrirPelaCaixa(api, 'Sumiu')
    const listagens = () => api.pedidos.filter((pedido) => pedido.rota === 'GET /api/v1/notificacoes/').length
    const antes = listagens()
    expect(await screen.findByText('Algo deu errado. Tente de novo.')).toBeOnTheScreen()
    expect(screen.queryByText('Não encontrada.')).toBeNull()
    await waitFor(() => expect(listagens()).toBeGreaterThan(antes))
  })

  it('o botão de voltar tem rótulo para o leitor de tela e pelo menos 44 por 44 pontos', async () => {
    const item = notificacao({ titulo: 'Uma notificação' })
    await abrirPelaCaixa(apiComCaixa([item]), 'Uma notificação')
    const voltar = await screen.findByRole('button', { name: 'Voltar' })
    const estilo = StyleSheet.flatten(voltar.props.style)
    expect(estilo.minWidth).toBeGreaterThanOrEqual(44)
    expect(estilo.minHeight).toBeGreaterThanOrEqual(44)
  })

  it('neste marco, nenhum tipo de item tem tela no app: o destino é sempre a notificação aberta', () => {
    expect(destinoDoItem('acesso.usuario', '0190a0b0-0000-7000-8000-0000000000a1')).toBeNull()
    expect(destinoDoItem('financeiro.saida', '0190a0b0-0000-7000-8000-0000000000a1')).toBeNull()
  })
})
