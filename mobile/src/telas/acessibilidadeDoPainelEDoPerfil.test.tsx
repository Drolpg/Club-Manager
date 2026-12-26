import { fireEvent, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { apiDoPerfil, cobrancaDoPerfil, eventoDoPerfil, PERFIL, perfil } from '@/test/painelFalso'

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

type Elemento = { props: { style?: unknown; accessibilityLabel?: unknown; accessibilityRole?: unknown } }

function conferirAlvo(elemento: Elemento) {
  const plano = StyleSheet.flatten(elemento.props.style as never) ?? {}
  expect(plano.minHeight).toBeGreaterThanOrEqual(44)
  expect(String(elemento.props.accessibilityLabel ?? '').length).toBeGreaterThan(0)
  expect(elemento.props.accessibilityRole).toBe('button')
}

describe('acessibilidade do painel e do perfil (RNF-21)', () => {
  it('cada título de bloco é cabeçalho e todo tocável novo tem alvo, papel e rótulo', async () => {
    const cobrancas = { itens: [cobrancaDoPerfil(1)], tem_mais: true }
    const eventos = { itens: [eventoDoPerfil(1)], tem_mais: true }
    await abrirApp(apiDoPerfil({ [PERFIL]: () => json(200, perfil({ cobrancas, eventos })) }))

    for (const nome of ['Dezembro de 2026', 'Hoje, 19/12/2026', 'Minhas cobranças']) {
      expect(await screen.findByRole('header', { name: nome })).toBeOnTheScreen()
    }
    for (const nome of ['Mês anterior', 'Próximo mês', 'Ver minhas cobranças']) {
      conferirAlvo(screen.getByRole('button', { name: nome }))
    }

    await fireEvent.press(screen.getByRole('tab', { name: 'Mais' }))
    const botao = await screen.findByRole('button', { name: 'Meu perfil' })
    conferirAlvo(botao)
    await fireEvent.press(botao)
    await screen.findByText('Mensalidade 1')

    for (const nome of [
      'Meu perfil',
      'Cadastro',
      'Meu acesso',
      'Histórico de pagamentos',
      'Eventos relacionados',
    ]) {
      expect(screen.getByRole('header', { name: nome })).toBeOnTheScreen()
    }
    for (const nome of ['Abrir cobrança', 'Carregar mais cobranças', 'Carregar mais eventos', /^Evento 1,/]) {
      conferirAlvo(screen.getByRole('button', { name: nome }))
    }
  })
})
