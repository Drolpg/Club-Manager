// A API recusa a data no futuro com um código próprio e diz em qual campo ela está: o campo é destacado, como
// nas recusas de validação (RNF-16, RNF-21).
import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { router, type Href } from 'expo-router'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import { CATEGORIA_PATROCINIO, rotasDeEntradas } from '@/test/entradasERecorrenciasFalso'
import {
  apiFinanceiroFalsa,
  detalheDaCobranca,
  PESSOA_BRUNO,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { detalheDaSaidaFalso, rotasDoDetalheDaSaida, SAIDA_ID } from '@/test/saidasELancamentosFalso'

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

const MENSAGEM = 'A data não pode estar no futuro.'
const COBRANCA = '0190e000-0000-7000-8000-000000000101'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const dataFutura = (campo: string) => erroDaApi(422, 'DATA_FUTURA', MENSAGEM, { [campo]: [MENSAGEM] })

async function abrir(tela: Href, rotas: Record<string, Responder>) {
  await abrirApp(apiFinanceiroFalsa(rotasBaseFinanceiro(rotas)))
  await screen.findByText(/^Olá/)
  await act(async () => router.push(tela))
}

// O campo inteiro: o rótulo, a caixa de texto e, com recusa, a mensagem dela.
function campo(testID: string) {
  const grupo = screen.getByTestId(testID).parent?.parent
  if (!grupo) throw new Error(`O campo ${testID} não está num grupo.`)
  return within(grupo)
}

async function esperarARecusaNoCampo(testID: string) {
  expect((await screen.findAllByText(MENSAGEM)).length).toBeGreaterThan(0)
  expect(campo(testID).getByRole('alert')).toHaveTextContent(MENSAGEM)
}

describe('data no futuro', () => {
  it('na entrada, destaca "Data" e mantém o que foi digitado', async () => {
    await abrir('/entrada/nova', {
      ...rotasDeEntradas([]),
      'POST /api/v1/financeiro/entradas/': dataFutura('data'),
    })
    await fireEvent.press(await screen.findByRole('radio', { name: CATEGORIA_PATROCINIO.nome }))
    await fireEvent.changeText(screen.getByLabelText('Data'), '31/12/2026')
    await fireEvent.press(screen.getByRole('button', { name: 'Registrar entrada' }))

    await esperarARecusaNoCampo('nova-entrada-data')
    expect(screen.getByLabelText('Data').props.value).toBe('31/12/2026')
  })

  it('no pagamento, destaca "Data do pagamento"', async () => {
    await abrir(`/cobranca/${COBRANCA}`, {
      [`GET /api/v1/financeiro/cobrancas/${COBRANCA}/`]: () =>
        json(200, detalheDaCobranca({ id: COBRANCA })),
      [`GET /api/v1/financeiro/cobrancas/${COBRANCA}/historico/`]: () => json(200, []),
      'GET /api/v1/financeiro/pessoas/': () => json(200, [PESSOA_BRUNO]),
      [`POST /api/v1/financeiro/cobrancas/${COBRANCA}/pagamentos/`]: dataFutura('data_pagamento'),
    })
    await fireEvent.press(await screen.findByRole('button', { name: 'Registrar pagamento' }))
    await fireEvent.press(screen.getByTestId('pagamento-forma-em-mao'))
    await fireEvent.press(await screen.findByText(PESSOA_BRUNO.nome))
    await fireEvent.press(screen.getByTestId('pagamento-confirmar'))

    await esperarARecusaNoCampo('pagamento-data')
  })

  it('na devolução, destaca "Data (opcional)"', async () => {
    await abrir(`/saida/${SAIDA_ID}`, {
      ...rotasDoDetalheDaSaida(
        detalheDaSaidaFalso({ situacao: 'EM_CONFERENCIA', acoes: ['devolver_sobra'] }),
      ),
      [`POST /api/v1/financeiro/saidas/${SAIDA_ID}/devolucoes/`]: dataFutura('data'),
    })
    await fireEvent.press(await screen.findByRole('button', { name: 'Devolver sobra' }))
    await fireEvent.changeText(screen.getByLabelText('Valor devolvido (R$)'), '50')
    await fireEvent.changeText(screen.getByLabelText('Data (opcional)'), '31/12/2026')
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    await esperarARecusaNoCampo('saida-devolucao-data')
  })

  it('no envio, que não tem campo de data no app, a recusa aparece junto ao botão', async () => {
    await abrir(`/saida/${SAIDA_ID}`, {
      ...rotasDoDetalheDaSaida(
        detalheDaSaidaFalso({ situacao: 'AGUARDANDO_ENVIO', acoes: ['enviar_recurso'] }),
      ),
      [`POST /api/v1/financeiro/saidas/${SAIDA_ID}/envios/`]: dataFutura('enviado_em'),
    })
    await fireEvent.press(await screen.findByRole('button', { name: 'Enviar recurso' }))
    await fireEvent.changeText(screen.getByLabelText('Valor enviado (R$)'), '50')
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText(MENSAGEM)).toBeOnTheScreen()
  })
})
