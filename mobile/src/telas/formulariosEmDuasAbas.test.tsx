// Com uma pilha por aba, dois formulários convivem: o que um termina não pode apagar o arquivo que o outro ainda
// vai enviar. E um arquivo que sumiu não é falta de conexão.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { arquivosEnvioEstado, imagePickerEstado, limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import { CATEGORIA_PATROCINIO, entradaFalsa, rotasDeEntradas } from '@/test/entradasERecorrenciasFalso'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import {
  CATEGORIA_MATERIAL,
  COTACOES,
  GASTOS,
  rotasDoFormulario,
  SETOR_BASE,
} from '@/test/formularioDoGastoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('node:crypto').randomUUID() }))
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

const REGISTRAR = 'POST /api/v1/financeiro/entradas/'
const ORCAMENTO = { uri: 'file:///tmp/orcamento.jpg', width: 1200, height: 900, fileName: 'orcamento.jpg' }
const RECIBO = { uri: 'file:///tmp/recibo.jpg', width: 800, height: 600, fileName: 'recibo.jpg' }

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const tocarNaAba = (nome: string) => fireEvent.press(screen.getByRole('tab', { name: nome }))
const tocar = (testID: string) => fireEvent.press(screen.getByTestId(testID))
const enviosNoCache = () =>
  [...arquivosEnvioEstado.gravados.keys()].filter((uri) => uri.startsWith('file:///cache/envios/'))

async function gastoPreenchidoNoInicio() {
  const falsa = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      ...rotasDeEntradas([]),
      ...rotasDoFormulario(),
      [REGISTRAR]: () => json(201, entradaFalsa()),
    }),
  )
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push('/gasto/novo'))
  await fireEvent.press(await screen.findByRole('radio', { name: CATEGORIA_MATERIAL.nome }))
  await fireEvent.press(screen.getByRole('radio', { name: SETOR_BASE.nome }))
  await fireEvent.changeText(screen.getByLabelText('Descrição geral'), 'Bolas de treino')
  await fireEvent.changeText(screen.getByLabelText('Descrição do item 1'), 'Bola oficial')
  await fireEvent.changeText(screen.getByLabelText('Valor do item 1 (R$)'), '150')
  imagePickerEstado.resultadoCamera = { canceled: false, assets: [ORCAMENTO] }
  await tocar('gasto-tirar-foto')
  await screen.findByText('Cotação escolhida: orcamento.jpg')
  return falsa
}

const enviados = (falsa: ReturnType<typeof apiFinanceiroFalsa>, rota: string) =>
  falsa.pedidos.filter((pedido) => pedido.rota === rota)

it('registrar uma entrada não apaga o anexo do gasto aberto em outra aba, que ainda é enviado', async () => {
  const falsa = await gastoPreenchidoNoInicio()
  await tocarNaAba('Financeiro')
  await act(async () => router.push('/entrada/nova'))
  await fireEvent.press(await screen.findByRole('radio', { name: CATEGORIA_PATROCINIO.nome }))
  await fireEvent.changeText(screen.getByTestId('nova-entrada-valor'), '10')
  await fireEvent.changeText(screen.getByTestId('nova-entrada-origem'), 'Rifa')
  imagePickerEstado.resultadoCamera = { canceled: false, assets: [RECIBO] }
  await tocar('nova-entrada-tirar-foto')
  await screen.findByText('Comprovante escolhido: recibo.jpg')
  expect(enviosNoCache()).toHaveLength(2)

  await tocar('nova-entrada-enviar')
  await screen.findByText('Entrada registrada.')

  // Só o arquivo desta entrada saiu.
  expect(enviosNoCache()).toHaveLength(1)
  await tocarNaAba('Início')
  await tocar('gasto-enviar')
  await screen.findByTestId('detalhe-da-solicitacao')
  expect(enviados(falsa, COTACOES)).toHaveLength(1)
  expect(enviados(falsa, GASTOS)).toHaveLength(1)
})

it('o arquivo que sumiu do aparelho pede outra escolha, sem culpar a conexão', async () => {
  const falsa = await gastoPreenchidoNoInicio()
  for (const uri of enviosNoCache()) arquivosEnvioEstado.gravados.delete(uri)

  await tocar('gasto-enviar')

  expect(
    await screen.findByText('O arquivo escolhido não está mais no aparelho. Escolha o arquivo de novo.'),
  ).toBeOnTheScreen()
  expect(screen.queryByText(/O servidor não respondeu|Confira a sua conexão/)).toBeNull()
  expect(enviados(falsa, COTACOES)).toHaveLength(0)

  // Escolher de novo resolve.
  await tocar('gasto-trocar')
  await tocar('gasto-tirar-foto')
  await waitFor(() => expect(enviosNoCache()).toHaveLength(1))
  await tocar('gasto-enviar')
  await screen.findByTestId('detalhe-da-solicitacao')
  expect(enviados(falsa, GASTOS)).toHaveLength(1)
})
