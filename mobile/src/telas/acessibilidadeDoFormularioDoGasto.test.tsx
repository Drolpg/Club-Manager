import { act, fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'
import { StyleSheet } from 'react-native'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import { apiFinanceiroFalsa, PESSOA_CARLA, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import {
  CATEGORIA_MATERIAL,
  REFERENCIAS,
  referenciasDoGasto,
  rotasDoFormulario,
} from '@/test/formularioDoGastoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { rotasDeSaidas, saidaFalsa } from '@/test/saidasELancamentosFalso'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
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

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

type Elemento = { props: { style?: unknown; accessibilityLabel?: unknown; accessibilityRole?: unknown } }

function conferirAlvo(elemento: Elemento) {
  const plano = StyleSheet.flatten(elemento.props.style as never) ?? {}
  expect(plano.minHeight).toBeGreaterThanOrEqual(44)
  expect(plano.minWidth).toBeGreaterThanOrEqual(44)
  expect(String(elemento.props.accessibilityLabel ?? '').length).toBeGreaterThan(0)
  expect(typeof elemento.props.accessibilityRole).toBe('string')
}

describe('acessibilidade do formulário do gasto (RF-171, RNF-21)', () => {
  it('botões, escolhas e campos dos itens têm alvo, papel e rótulo, sem cortar o texto', async () => {
    const falsa = apiFinanceiroFalsa(
      rotasBaseFinanceiro({
        'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: ['ver_saidas', 'pedir_gasto'] }),
        ...rotasDeSaidas([saidaFalsa()]),
        ...rotasDoFormulario({
          [REFERENCIAS]: () =>
            json(
              200,
              referenciasDoGasto({ precisa_indicar_aprovador: true, aprovadores_elegiveis: [PESSOA_CARLA] }),
            ),
        }),
      }),
    )
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
    await fireEvent.press(await screen.findByRole('tab', { name: 'Saídas' }))
    conferirAlvo(await screen.findByRole('button', { name: 'Pedir gasto' }))
    await act(async () => router.push('/gasto/novo'))
    await screen.findByRole('radio', { name: CATEGORIA_MATERIAL.nome })
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar item' }))

    for (const nome of [
      'Voltar',
      'Adicionar item',
      'Remover item 1',
      'Remover item 2',
      'Tirar foto',
      'Escolher da galeria',
      'Escolher arquivo',
      'Enviar solicitação',
    ]) {
      conferirAlvo(screen.getByRole('button', { name: nome }))
    }
    for (const nome of [CATEGORIA_MATERIAL.nome, PESSOA_CARLA.nome]) {
      const opcao = screen.getByRole('radio', { name: nome })
      expect(StyleSheet.flatten(opcao.props.style).minHeight).toBeGreaterThanOrEqual(44)
    }
    for (const campo of ['Descrição geral', 'Descrição do item 2', 'Valor do item 2 (R$)']) {
      expect(screen.getByLabelText(campo)).toBeOnTheScreen()
    }
    for (const texto of ['Itens do gasto', 'Cotação (opcional)', 'Aprovador indicado']) {
      const elemento = screen.getByText(texto)
      expect(elemento.props.numberOfLines).toBeUndefined()
      expect(elemento.props.allowFontScaling).not.toBe(false)
    }
  })
})
