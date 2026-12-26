import { act, fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { imagePickerEstado, limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'
import {
  detalheDaSaidaFalso,
  envioFalso,
  estornoFalso,
  lancamentoFalso,
  rotasDeSaidas,
  rotasDoDetalheDaSaida,
  SAIDA_ID,
  saidaFalsa,
} from '@/test/saidasELancamentosFalso'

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

const FAIXA = 'Sem conexão. Você vê o que já foi carregado; as ações voltam com a conexão.'
const ENVIAR = `POST /api/v1/financeiro/saidas/${SAIDA_ID}/envios/`

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
  definirRede(true)
})

const desabilitado = (nome: string) =>
  screen.getByRole('button', { name: nome }).props.accessibilityState?.disabled

describe('saídas sem conexão (RF-171)', () => {
  it('a lista carregada continua, com Carregar mais bloqueado', async () => {
    await abrirApp(
      apiFinanceiroFalsa(
        rotasBaseFinanceiro({
          'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: ['ver_saidas'] }),
          ...rotasDeSaidas([], {
            'GET /api/v1/financeiro/saidas/': () => json(200, { itens: [saidaFalsa()], tem_mais: true }),
          }),
        }),
      ),
    )
    await screen.findByText(/^Olá/)
    await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
    await fireEvent.press(await screen.findByRole('tab', { name: 'Saídas' }))
    await screen.findByTestId(`saida-${SAIDA_ID}`)

    await act(async () => definirRede(false))
    expect(await screen.findByText(FAIXA)).toBeOnTheScreen()
    expect(screen.getByTestId(`saida-${SAIDA_ID}`)).toBeOnTheScreen()
    expect(desabilitado('Carregar mais')).toBe(true)
  })

  it('no detalhe, ações e comprovante ficam bloqueados; o digitado e a foto ficam', async () => {
    imagePickerEstado.resultadoCamera = {
      canceled: false,
      assets: [{ uri: 'file:///tmp/offline.jpg', width: 800, height: 600, fileName: 'offline.jpg' }],
    }
    const falsa = apiFinanceiroFalsa(
      rotasBaseFinanceiro({
        ...rotasDoDetalheDaSaida(
          detalheDaSaidaFalso({ acoes: ['enviar_recurso', 'prestar_contas'], envios: [envioFalso()] }),
        ),
        [ENVIAR]: () => json(201, detalheDaSaidaFalso()),
      }),
    )
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    await act(async () => router.push(`/saida/${SAIDA_ID}`))
    await fireEvent.press(await screen.findByRole('button', { name: 'Enviar recurso' }))
    await fireEvent.changeText(screen.getByLabelText('Valor enviado (R$)'), '300')
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    await screen.findByText('Comprovante escolhido: offline.jpg')

    await act(async () => definirRede(false))
    expect(await screen.findByText(FAIXA)).toBeOnTheScreen()
    expect(desabilitado('Prestar contas')).toBe(true)
    expect(desabilitado('Confirmar')).toBe(true)
    expect(desabilitado('Abrir comprovante do envio (ted.pdf)')).toBe(true)
    expect(screen.getByLabelText('Valor enviado (R$)').props.value).toBe('300')
    expect(falsa.pedidos.some((p) => p.rota === ENVIAR)).toBe(false)

    await act(async () => definirRede(true))
    expect(screen.getByText('Comprovante escolhido: offline.jpg')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))
    expect(await screen.findByText('Pronto: a saída foi atualizada.')).toBeOnTheScreen()
  })

  it('na devolução da sobra, confirmar e comprovante ficam bloqueados; o digitado fica', async () => {
    const devolver = `POST /api/v1/financeiro/saidas/${SAIDA_ID}/devolucoes/`
    const falsa = apiFinanceiroFalsa(
      rotasBaseFinanceiro({
        ...rotasDoDetalheDaSaida(
          detalheDaSaidaFalso({ situacao: 'EM_CONFERENCIA', acoes: ['devolver_sobra', 'liquidar'] }),
        ),
        [devolver]: () => json(201, {}),
      }),
    )
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    await act(async () => router.push(`/saida/${SAIDA_ID}`))
    await fireEvent.press(await screen.findByRole('button', { name: 'Devolver sobra' }))
    await fireEvent.changeText(screen.getByLabelText('Valor devolvido (R$)'), '50')

    await act(async () => definirRede(false))
    expect(await screen.findByText(FAIXA)).toBeOnTheScreen()
    expect(desabilitado('Liquidar')).toBe(true)
    expect(desabilitado('Confirmar')).toBe(true)
    expect(desabilitado('Tirar foto')).toBe(true)
    expect(desabilitado('Escolher da galeria')).toBe(true)
    expect(desabilitado('Escolher arquivo')).toBe(true)
    expect(screen.getByLabelText('Valor devolvido (R$)').props.value).toBe('50')
    expect(falsa.pedidos.some((p) => p.rota === devolver)).toBe(false)

    await act(async () => definirRede(true))
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))
    expect(await screen.findByText('Devolução registrada.')).toBeOnTheScreen()
  })

  it('estornos e lançamentos carregados continuam, com Carregar mais bloqueado', async () => {
    await abrirApp(
      apiFinanceiroFalsa(
        rotasBaseFinanceiro({
          'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: ['ver_saidas', 'ver_lancamentos'] }),
          ...rotasDeSaidas([saidaFalsa()], {
            'GET /api/v1/financeiro/estornos/': () => json(200, { itens: [estornoFalso()], tem_mais: true }),
            'GET /api/v1/financeiro/lancamentos/': () =>
              json(200, { itens: [lancamentoFalso()], tem_mais: true }),
          }),
        }),
      ),
    )
    await screen.findByText(/^Olá/)
    await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
    await fireEvent.press(await screen.findByRole('tab', { name: 'Lançamentos' }))
    await screen.findByTestId(`lancamento-SAIDA-${SAIDA_ID}`)

    await act(async () => definirRede(false))
    expect(await screen.findByText(FAIXA)).toBeOnTheScreen()
    expect(screen.getByTestId(`lancamento-SAIDA-${SAIDA_ID}`)).toBeOnTheScreen()
    expect(desabilitado('Carregar mais')).toBe(true)

    await act(async () => definirRede(true))
    await fireEvent.press(screen.getByRole('tab', { name: 'Saídas' }))
    await fireEvent.press(await screen.findByTestId('saidas-estornos'))
    await screen.findByTestId('estorno-0190d000-0000-7000-8000-000000000051')

    await act(async () => definirRede(false))
    expect(await screen.findByText(FAIXA)).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Abrir o registro' })).toBeOnTheScreen()
    expect(desabilitado('Carregar mais')).toBe(true)
  })
})
