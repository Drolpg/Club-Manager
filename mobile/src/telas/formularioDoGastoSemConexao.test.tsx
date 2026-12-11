import { act, fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { imagePickerEstado, limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { CATEGORIA_MATERIAL, GASTOS, rotasDoFormulario, SETOR_BASE } from '@/test/formularioDoGastoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'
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

const FAIXA = 'Sem conexão. Você vê o que já foi carregado; as ações voltam com a conexão.'
const FOTO = { uri: 'file:///tmp/orcamento.jpg', width: 1200, height: 900, fileName: 'orcamento.jpg' }

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
  imagePickerEstado.resultadoCamera = { canceled: false, assets: [FOTO] }
})

afterEach(() => {
  jest.restoreAllMocks()
  definirRede(true)
})

const desabilitado = (nome: string) =>
  screen.getByRole('button', { name: nome }).props.accessibilityState?.disabled

describe('formulário do gasto sem conexão (RF-171)', () => {
  it('no pedido de gasto, enviar e a cotação ficam bloqueados; o preenchido fica', async () => {
    const falsa = apiFinanceiroFalsa(rotasBaseFinanceiro(rotasDoFormulario()))
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    await act(async () => router.push('/gasto/novo'))
    await screen.findByRole('radio', { name: CATEGORIA_MATERIAL.nome })
    await fireEvent.changeText(screen.getByLabelText('Descrição geral'), 'Bolas de treino')
    await fireEvent.press(screen.getByRole('radio', { name: CATEGORIA_MATERIAL.nome }))
    await fireEvent.press(screen.getByRole('radio', { name: SETOR_BASE.nome }))
    await fireEvent.changeText(screen.getByLabelText('Descrição do item 1'), 'Bola')
    await fireEvent.changeText(screen.getByLabelText('Valor do item 1 (R$)'), '150')
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    await screen.findByText('Cotação escolhida: orcamento.jpg')

    await act(async () => definirRede(false))

    expect(await screen.findByText(FAIXA)).toBeOnTheScreen()
    expect(desabilitado('Enviar solicitação')).toBe(true)
    await fireEvent.press(screen.getByRole('button', { name: 'Trocar' }))
    expect(desabilitado('Tirar foto')).toBe(true)
    expect(desabilitado('Escolher da galeria')).toBe(true)
    expect(desabilitado('Escolher arquivo')).toBe(true)
    expect(screen.getByLabelText('Descrição geral').props.value).toBe('Bolas de treino')
    expect(screen.getByLabelText('Valor do item 1 (R$)').props.value).toBe('150')
    expect(falsa.pedidos.some((p) => p.rota === GASTOS)).toBe(false)

    await act(async () => definirRede(true))
    expect(screen.getByText('Cotação escolhida: orcamento.jpg')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar solicitação' }))
    expect(await screen.findByTestId('detalhe-da-solicitacao')).toBeOnTheScreen()
  })

  it('no complemento, confirmar fica bloqueado e o digitado fica', async () => {
    const complementos = `POST /api/v1/financeiro/saidas/${SAIDA_ID}/complementos/`
    const falsa = apiFinanceiroFalsa(
      rotasBaseFinanceiro({
        ...rotasDoDetalheDaSaida(
          detalheDaSaidaFalso({ situacao: 'EM_CONFERENCIA', acoes: ['pedir_complemento'] }),
        ),
        ...rotasDoFormulario({ [complementos]: () => json(201, {}) }),
      }),
    )
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    await act(async () => router.push(`/saida/${SAIDA_ID}`))
    await fireEvent.press(await screen.findByRole('button', { name: 'Pedir complemento' }))
    await fireEvent.changeText(await screen.findByLabelText('Descrição do item 1'), 'Pedágio')

    await act(async () => definirRede(false))

    expect(await screen.findByText(FAIXA)).toBeOnTheScreen()
    expect(desabilitado('Confirmar')).toBe(true)
    expect(screen.getByLabelText('Descrição do item 1').props.value).toBe('Pedágio')
    expect(falsa.pedidos.some((p) => p.rota === complementos)).toBe(false)
  })
})
