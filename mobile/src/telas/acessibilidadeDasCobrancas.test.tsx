import { fireEvent, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import {
  apiFinanceiroFalsa,
  CATEGORIA_MENSALIDADE,
  CHAVE_PIX_PADRAO,
  detalheDaCobranca,
  itemDeCobranca,
  PESSOA_BRUNO,
  PESSOA_CARLA,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('expo-clipboard', () => jest.requireActual('@/test/comprovantesFalsos').clipboardFalso)
jest.mock('expo-image-picker', () => jest.requireActual('@/test/comprovantesFalsos').imagePickerFalso)
jest.mock('expo-document-picker', () => jest.requireActual('@/test/comprovantesFalsos').documentPickerFalso)
jest.mock(
  'expo-image-manipulator',
  () => jest.requireActual('@/test/comprovantesFalsos').imageManipulatorFalso,
)
jest.mock(
  'expo-file-system',
  () => jest.requireActual('@/test/comprovantesFalsos').sistemaDeArquivosComEnviosFalso,
)

const ID = '0190e000-0000-7000-8000-000000000401'
const MOTIVO_ID = '0190m000-0000-7000-8000-000000000011'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

function conferirAlvo(
  elemento: { props: { style?: unknown; accessibilityLabel?: unknown; accessibilityRole?: unknown } },
  exigirLargura = true,
) {
  const plano = StyleSheet.flatten(elemento.props.style as never) ?? {}
  expect(plano.minHeight).toBeGreaterThanOrEqual(44)
  if (exigirLargura) {
    expect(plano.minWidth).toBeGreaterThanOrEqual(44)
  }
  expect(typeof elemento.props.accessibilityLabel).toBe('string')
  expect(String(elemento.props.accessibilityLabel).length).toBeGreaterThan(0)
  expect(typeof elemento.props.accessibilityRole).toBe('string')
}

function criarApiCompleta() {
  const item = itemDeCobranca({ id: ID })
  return apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      'GET /api/v1/financeiro/acoes/': () =>
        json(200, { acoes: ['ver_cobrancas', 'criar_cobranca', 'criar_cobrancas_em_lote'] }),
      'GET /api/v1/financeiro/minhas-cobrancas/': () => json(200, { itens: [item], tem_mais: false }),
      'GET /api/v1/financeiro/cobrancas/': () => json(200, { itens: [item], tem_mais: false }),
      'GET /api/v1/financeiro/categorias/': () => json(200, [CATEGORIA_MENSALIDADE]),
      'GET /api/v1/financeiro/chaves-pix/': () => json(200, [CHAVE_PIX_PADRAO]),
      'GET /api/v1/financeiro/pessoas/': () => json(200, [PESSOA_BRUNO, PESSOA_CARLA]),
      [`GET /api/v1/financeiro/cobrancas/${ID}/`]: () =>
        json(200, detalheDaCobranca({ id: ID, acoes: ['registrar_pagamento', 'renegociar'] })),
      [`GET /api/v1/financeiro/cobrancas/${ID}/historico/`]: () => json(200, []),
      'GET /api/v1/aprovacoes/motivos/': () =>
        json(200, [
          { id: MOTIVO_ID, tipo_de_decisao: 'financeiro.divida_decidir', texto: 'Acordo', ativo: true },
        ]),
    }),
  )
}

describe('acessibilidade das cobranças no app', () => {
  it('garante alvo mínimo, papel e rótulo nos tocáveis de lista, detalhe, pagamento e parcelas', async () => {
    await abrirApp(criarApiCompleta())
    await screen.findByText(/^Olá/)
    await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))

    conferirAlvo(await screen.findByTestId('financeiro-opcao-minhas'))
    conferirAlvo(screen.getByTestId('financeiro-opcao-gestao'))
    conferirAlvo(await screen.findByTestId(`cobranca-${ID}`))

    // Abre detalhe: voltar, copiar Pix, QR Code com papel image e rótulo, botões de pagamento
    await fireEvent.press(screen.getByTestId(`cobranca-${ID}`))
    conferirAlvo(await screen.findByTestId('cobranca-voltar'))
    conferirAlvo(await screen.findByTestId('copiar-codigo-pix'))
    expect(screen.getByRole('image', { name: 'QR Code Pix' })).toBeOnTheScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Registrar pagamento' }))
    conferirAlvo(screen.getByTestId('pagamento-tirar-foto'))
    conferirAlvo(screen.getByTestId('pagamento-escolher-galeria'))
    conferirAlvo(screen.getByTestId('pagamento-escolher-arquivo'))
    conferirAlvo(screen.getByTestId('pagamento-confirmar'))

    // Abre renegociar: seletor de motivo, adicionar e remover parcelas
    await fireEvent.press(screen.getByRole('button', { name: 'Renegociar' }))
    conferirAlvo(await screen.findByTestId(`motivo-${MOTIVO_ID}`), false)
    conferirAlvo(screen.getByTestId('parcela-adicionar'))
    await fireEvent.press(screen.getByTestId('parcela-adicionar'))
    conferirAlvo(screen.getByTestId('parcela-remover-2'))
  })

  it('garante alvo mínimo, papel e rótulo nas telas de nova cobrança e cobrança em lote', async () => {
    await abrirApp(criarApiCompleta())
    await screen.findByText(/^Olá/)
    await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
    await fireEvent.press(await screen.findByRole('tab', { name: 'Cobranças' }))

    conferirAlvo(await screen.findByRole('button', { name: 'Nova cobrança' }))
    conferirAlvo(screen.getByRole('button', { name: 'Cobrança em lote' }))

    // Nova cobrança: voltar, pessoa (radio), categoria (radio), chave Pix, enviar
    await fireEvent.press(screen.getByRole('button', { name: 'Nova cobrança' }))
    conferirAlvo(await screen.findByTestId('nova-cobranca-voltar'))
    conferirAlvo(await screen.findByTestId(`devedor-${PESSOA_BRUNO.id}`), false)
    conferirAlvo(screen.getByTestId(`categoria-${CATEGORIA_MENSALIDADE.id}`), false)
    conferirAlvo(screen.getByTestId('chave-pix-padrao'), false)
    conferirAlvo(screen.getByTestId('nova-cobranca-enviar'))

    // Cobrança em lote: voltar, checkboxes de pessoas, categoria, enviar
    await fireEvent.press(screen.getByTestId('nova-cobranca-voltar'))
    await fireEvent.press(await screen.findByRole('button', { name: 'Cobrança em lote' }))
    conferirAlvo(await screen.findByTestId('lote-cobrancas-voltar'))
    conferirAlvo(await screen.findByTestId(`devedor-${PESSOA_BRUNO.id}`))
    conferirAlvo(screen.getByTestId(`categoria-${CATEGORIA_MENSALIDADE.id}`), false)
    conferirAlvo(screen.getByTestId('lote-enviar'))
  })
})
