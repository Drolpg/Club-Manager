import { act, fireEvent, screen } from '@testing-library/react-native'

import { json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { imagePickerEstado, limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import {
  apiFinanceiroFalsa,
  detalheDaCobranca,
  itemDeCobranca,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'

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

const ID = '0190e000-0000-7000-8000-000000000201'
const DETALHE = `GET /api/v1/financeiro/cobrancas/${ID}/`
const HISTORICO = `GET /api/v1/financeiro/cobrancas/${ID}/historico/`
const PAGAMENTOS = `POST /api/v1/financeiro/cobrancas/${ID}/pagamentos/`

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrirDetalhe(extras: Record<string, Responder> = {}) {
  const item = itemDeCobranca({ id: ID })
  const falsa = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      'GET /api/v1/financeiro/minhas-cobrancas/': () => json(200, { itens: [item], tem_mais: false }),
      [DETALHE]: () => json(200, detalheDaCobranca({ id: ID })),
      [HISTORICO]: () => json(200, []),
      [PAGAMENTOS]: () => json(201, detalheDaCobranca({ id: ID, situacao: 'EM_VALIDACAO', acoes: [] })),
      ...extras,
    }),
  )
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
  await fireEvent.press(await screen.findByTestId(`cobranca-${ID}`))
  await screen.findByRole('header', { name: 'Mensalidade de dezembro' })
  return falsa
}

describe('cobranças sem conexão', () => {
  it(
    'permite escolher foto sem rede, bloqueia Confirmar até a rede voltar e mantém comprovante em queda',
    async () => {
    imagePickerEstado.resultadoCamera = {
      canceled: false,
      assets: [{ uri: 'file:///tmp/offline.jpg', width: 1000, height: 1000, fileName: 'offline.jpg' }],
    }
    const falsa = await abrirDetalhe()
    await fireEvent.press(screen.getByRole('button', { name: 'Registrar pagamento' }))

    await act(async () => definirRede(false))
    expect(
      await screen.findByText(
        'Sem conexão. Você vê o que já foi carregado; as ações voltam com a conexão.',
      ),
    ).toBeOnTheScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    expect(await screen.findByText('Comprovante escolhido: offline.jpg')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Confirmar' }).props.accessibilityState).toMatchObject({
      disabled: true,
    })

    // Rede volta, mas cai no meio do envio
    falsa.desligarRede()
    await act(async () => definirRede(true))
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))
    expect(
      await screen.findByText('Não foi possível falar com o servidor. Confira a sua conexão.'),
    ).toBeOnTheScreen()
    expect(screen.getByText('Comprovante escolhido: offline.jpg')).toBeOnTheScreen()

    // Com a rede de volta de verdade, confirma o envio
    falsa.ligarRede()
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))
    expect(await screen.findByText('Pronto: a cobrança foi atualizada.')).toBeOnTheScreen()
  })

  it('bloqueia botões de decisão da gestão sem rede e preserva o texto digitado no formulário', async () => {
    const rotaIsentar = `POST /api/v1/financeiro/cobrancas/${ID}/isentar/`
    await abrirDetalhe({
      [DETALHE]: () => json(200, detalheDaCobranca({ id: ID, acoes: ['isentar', 'cancelar'] })),
      [rotaIsentar]: () => json(200, detalheDaCobranca({ id: ID, situacao: 'ISENTA', acoes: [] })),
    })

    await fireEvent.press(screen.getByRole('button', { name: 'Isentar' }))
    await fireEvent.changeText(screen.getByLabelText('Justificativa'), 'Texto preservado sem conexão')

    await act(async () => definirRede(false))
    expect(screen.getByRole('button', { name: 'Cancelar' }).props.accessibilityState).toMatchObject({
      disabled: true,
    })
    expect(screen.getByRole('button', { name: 'Confirmar' }).props.accessibilityState).toMatchObject({
      disabled: true,
    })
    expect(screen.getByLabelText('Justificativa').props.value).toBe('Texto preservado sem conexão')

    await act(async () => definirRede(true))
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))
    expect(await screen.findByText('Pronto: a cobrança foi atualizada.')).toBeOnTheScreen()
  })
})
