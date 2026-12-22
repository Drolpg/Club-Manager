import { fireEvent, screen, within } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { apiFalsa, json, semConteudo, sessaoAtual, USUARIO_A, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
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

function criarApi(acoesAprovacoes: string[], naoLidas: number, extras: Record<string, Responder> = {}) {
  return apiFalsa({
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
    'GET /api/v1/acesso/app/sessao/': sessaoAtual({ ...USUARIO_A, admin: false, tem_cargo: false }),
    'DELETE /api/v1/acesso/app/sessao/': semConteudo,
    'GET /api/v1/aprovacoes/acoes/': () => json(200, { acoes: acoesAprovacoes }),
    'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: [] }),
    'GET /api/v1/eventos/acoes/': () => json(200, { acoes: [] }),
    'GET /api/v1/comunicacao/acoes/': () => json(200, { acoes: [] }),
    'GET /api/v1/notificacoes/resumo/': () => json(200, { nao_lidas: naoLidas, mais_recente_id: null }),
    ...extras,
  })
}

describe('barra de abas inferior acessível (RF-171, RNF-21)', () => {
  it('rola horizontalmente, mantém rótulos sem truncar, alvos >= 48 e selo escalável', async () => {
    await abrirApp(criarApi(['ver_solicitacoes'], 3))
    expect(await screen.findByRole('tab', { name: 'Aprovações' })).toBeOnTheScreen()

    const barra = screen.getByTestId('barra-de-abas')
    expect(barra.props.horizontal).toBe(true)

    const abasEsperadas = [
      { id: 'aba-inicio', texto: 'Início', rotulo: 'Início' },
      { id: 'aba-aprovacoes', texto: 'Aprovações', rotulo: 'Aprovações' },
      { id: 'aba-financeiro', texto: 'Financeiro', rotulo: 'Financeiro' },
      { id: 'aba-notificacoes', texto: 'Notificações', rotulo: 'Notificações, 3 não lidas' },
      { id: 'aba-mais', texto: 'Mais', rotulo: 'Mais' },
    ]

    for (const item of abasEsperadas) {
      const aba = screen.getByTestId(item.id)
      const estilo = StyleSheet.flatten(aba.props.style)
      expect(aba.props.accessibilityRole).toBe('tab')
      expect(aba.props.accessibilityLabel).toBe(item.rotulo)
      expect(estilo.minHeight).toBeGreaterThanOrEqual(48)
      expect(estilo.minWidth).toBeGreaterThanOrEqual(48)

      const rotulo = within(aba).getByText(item.texto)
      expect(rotulo.props.numberOfLines).toBeUndefined()
      expect(rotulo.props.ellipsizeMode).toBeUndefined()
      expect(rotulo.props.allowFontScaling).not.toBe(false)
    }

    const selo = screen.getByTestId('aba-notificacoes-selo')
    const estiloSelo = StyleSheet.flatten(selo.props.style)
    expect(estiloSelo.height).toBeUndefined()
    const numero = within(selo).getByText('3')
    expect(numero.props.allowFontScaling).not.toBe(false)

    await fireEvent.press(screen.getByRole('tab', { name: 'Mais' }))
    expect(await screen.findByText('Conta')).toBeOnTheScreen()
  })

  it('oculta Aprovações sem ver_solicitacoes e mostra selo 99+ sem altura fixa acima de 99', async () => {
    await abrirApp(criarApi([], 120))
    expect(await screen.findByRole('tab', { name: 'Notificações, 120 não lidas' })).toBeOnTheScreen()
    expect(screen.queryByRole('tab', { name: 'Aprovações' })).toBeNull()

    const selo = screen.getByTestId('aba-notificacoes-selo')
    expect(StyleSheet.flatten(selo.props.style).height).toBeUndefined()
    expect(within(selo).getByText('99+')).toBeOnTheScreen()
  })

  it('omite o selo quando há zero notificações não lidas', async () => {
    await abrirApp(criarApi([], 0))
    expect(await screen.findByText(/^Olá/)).toBeOnTheScreen()
    expect(screen.queryByTestId('aba-notificacoes-selo')).toBeNull()
    expect(screen.getByRole('tab', { name: 'Notificações' })).toBeOnTheScreen()
  })
})
