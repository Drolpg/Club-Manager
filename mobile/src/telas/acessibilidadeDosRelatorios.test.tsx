import { screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  abrirRelatorios,
  apiDosRelatorios,
  escolher,
  paginaDePedidos,
  pedido,
  PEDIDOS,
} from '@/test/relatoriosFalsos'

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

function conferirAlvo(elemento: Elemento, papel: string) {
  const bruto = elemento.props.style
  const estilo = typeof bruto === 'function' ? bruto({ pressed: false }) : bruto
  expect(StyleSheet.flatten(estilo as never)).toMatchObject({ minHeight: expect.any(Number) })
  expect((StyleSheet.flatten(estilo as never) as { minHeight: number }).minHeight).toBeGreaterThanOrEqual(44)
  expect(String(elemento.props.accessibilityLabel ?? '').length).toBeGreaterThan(0)
  expect(elemento.props.accessibilityRole).toBe(papel)
}

describe('acessibilidade dos relatórios (RNF-21)', () => {
  it('os títulos são cabeçalhos e todo tocável tem alvo, papel e rótulo', async () => {
    const parado = pedido(2, { situacao: 'FALHOU', disponivel: false, acoes: ['pedir_de_novo'] })
    await abrirRelatorios(apiDosRelatorios({ [PEDIDOS]: paginaDePedidos([pedido(1), parado], true) }))
    await escolher('Prestação de contas')
    await screen.findByRole('button', { name: 'Abrir' })

    for (const nome of ['Relatórios', 'Pedir relatório', 'Meus relatórios']) {
      expect(screen.getByRole('header', { name: nome })).toBeOnTheScreen()
    }
    for (const nome of ['Voltar', 'Pedir', 'Abrir', 'Pedir de novo', 'Carregar mais']) {
      conferirAlvo(screen.getByRole('button', { name: nome }), 'button')
    }
    for (const radio of screen.getAllByRole('radio')) conferirAlvo(radio, 'radio')
    conferirAlvo(screen.getByRole('checkbox', { name: 'Só pendentes' }), 'checkbox')
  })

  it('os textos acompanham a fonte do sistema', async () => {
    await abrirRelatorios(apiDosRelatorios({ [PEDIDOS]: paginaDePedidos([pedido(1)]) }))
    await screen.findByRole('button', { name: 'Abrir' })

    for (const texto of ['Pedir relatório', 'Meus relatórios', 'Extrato · PDF', 'Pronto', 'Abrir']) {
      expect(screen.getByText(texto).props.allowFontScaling).not.toBe(false)
    }
  })
})
