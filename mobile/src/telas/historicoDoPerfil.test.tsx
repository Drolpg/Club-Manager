import { fireEvent, screen } from '@testing-library/react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  apiDoPerfil,
  cobrancaDoPerfil,
  COBRANCAS_DO_PERFIL,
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

const PAGA = cobrancaDoPerfil(2, {
  situacao: 'PAGA',
  valor: '1234.50',
  pagamentos: [
    { forma: 'COMPROVANTE', data_pagamento: '2026-12-02', situacao: 'REJEITADO' },
    { forma: 'EM_MAO', data_pagamento: '2026-12-05', situacao: 'VALIDADO' },
  ],
})

function comCobrancas(temMais: boolean) {
  const cobrancas = { itens: [PAGA, cobrancaDoPerfil(1)], tem_mais: temMais }
  return () => json(200, perfil({ cobrancas }))
}

describe('histórico de pagamentos no perfil (RF-167, RF-100)', () => {
  it('lista as cobranças na ordem da API, com os pagamentos, e abre o detalhe', async () => {
    const api = apiDoPerfil({ [PERFIL]: comCobrancas(false) })
    await abrirPerfil(api)

    await screen.findByRole('header', { name: 'Histórico de pagamentos' })
    for (const texto of [
      'Paga\u00a0· R$\u00a01.234,50\u00a0· vence em 10/12/2026',
      'Comprovante\u00a0· 02/12/2026\u00a0· Rejeitado',
      'Em mão\u00a0· 05/12/2026\u00a0· Validado',
      'Aberta\u00a0· R$\u00a030,00\u00a0· vence em 10/12/2026',
    ]) {
      expect(screen.getByText(texto, { normalizer: (bruto) => bruto })).toBeOnTheScreen()
    }
    expect(screen.queryByRole('button', { name: 'Carregar mais cobranças' })).toBeNull()

    await fireEvent.press(screen.getAllByRole('button', { name: 'Abrir cobrança' })[0]!)

    const detalhe = `GET /api/v1/financeiro/cobrancas/${idNumerado(2)}/`
    expect(api.pedidos.map((pedido) => pedido.rota)).toContain(detalhe)
  })

  it('carrega mais a partir da última mostrada, até a API dizer que acabou', async () => {
    const segunda = paginaSeguinte([cobrancaDoPerfil(3)], true)
    const api = apiDoPerfil({ [PERFIL]: comCobrancas(true), [COBRANCAS_DO_PERFIL]: segunda.responder })
    await abrirPerfil(api)

    await fireEvent.press(await screen.findByRole('button', { name: 'Carregar mais cobranças' }))
    expect(await screen.findByText('Mensalidade 3')).toBeOnTheScreen()
    expect(segunda.consultas).toEqual([`?antes=${idNumerado(1)}&limite=10`])

    const terceira = paginaSeguinte([cobrancaDoPerfil(4)])
    api.rotas[COBRANCAS_DO_PERFIL] = terceira.responder
    await fireEvent.press(screen.getByRole('button', { name: 'Carregar mais cobranças' }))

    expect(await screen.findByText('Mensalidade 4')).toBeOnTheScreen()
    expect(terceira.consultas).toEqual([`?antes=${idNumerado(3)}&limite=10`])
    expect(screen.getByText('Mensalidade 1')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Carregar mais cobranças' })).toBeNull()
  })

  it('o erro da página seguinte fica na seção, e "Tentar de novo" busca a mesma página', async () => {
    const falha = erroDaApi(500, 'ERRO_INTERNO', 'Falhou a página.')
    const api = apiDoPerfil({ [PERFIL]: comCobrancas(true), [COBRANCAS_DO_PERFIL]: falha })
    await abrirPerfil(api)

    await fireEvent.press(await screen.findByRole('button', { name: 'Carregar mais cobranças' }))
    expect(await screen.findByText('Falhou a página.')).toBeOnTheScreen()
    expect(screen.getByText('Mensalidade 1')).toBeOnTheScreen()

    const segunda = paginaSeguinte([cobrancaDoPerfil(3)])
    api.rotas[COBRANCAS_DO_PERFIL] = segunda.responder
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))

    expect(await screen.findByText('Mensalidade 3')).toBeOnTheScreen()
    expect(segunda.consultas).toEqual([`?antes=${idNumerado(1)}&limite=10`])
    expect(screen.queryByText('Falhou a página.')).toBeNull()
  })
})
