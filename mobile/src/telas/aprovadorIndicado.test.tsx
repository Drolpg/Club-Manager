import { act, fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import { apiFinanceiroFalsa, PESSOA_BRUNO, PESSOA_CARLA, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import {
  CATEGORIA_MATERIAL,
  GASTOS,
  REFERENCIAS,
  referenciasDoGasto,
  rotasDoFormulario,
  SETOR_BASE,
} from '@/test/formularioDoGastoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  detalheDaSaidaFalso,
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

const EXIGIDA = referenciasDoGasto({
  precisa_indicar_aprovador: true,
  aprovadores_elegiveis: [PESSOA_BRUNO, PESSOA_CARLA],
})

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrirPedido(referencias: unknown, extras: Record<string, Responder> = {}) {
  const falsa = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: ['ver_saidas', 'pedir_gasto'] }),
      ...rotasDeSaidas([saidaFalsa()]),
      ...rotasDoFormulario({ [REFERENCIAS]: () => json(200, referencias), ...extras }),
    }),
  )
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push('/gasto/novo'))
  await screen.findByRole('radio', { name: CATEGORIA_MATERIAL.nome })
  await fireEvent.changeText(screen.getByLabelText('Descrição geral'), 'Bolas de treino')
  await fireEvent.press(screen.getByRole('radio', { name: CATEGORIA_MATERIAL.nome }))
  await fireEvent.press(screen.getByRole('radio', { name: SETOR_BASE.nome }))
  await fireEvent.changeText(screen.getByLabelText('Descrição do item 1'), 'Bola oficial')
  await fireEvent.changeText(screen.getByLabelText('Valor do item 1 (R$)'), '150')
  return falsa
}

function corpo(falsa: ReturnType<typeof apiFinanceiroFalsa>) {
  return falsa.pedidos.filter((p) => p.rota === GASTOS).at(-1)?.corpo as Record<string, unknown>
}

describe('aprovador indicado no pedido de gasto (RF-035, RNF-16)', () => {
  it('com a indicação exigida, mostra só os elegíveis da API e manda o escolhido', async () => {
    const falsa = await abrirPedido(EXIGIDA)

    expect(screen.getByText('Aprovador indicado')).toBeOnTheScreen()
    expect(screen.getByText('Escolha quem vai decidir este pedido.')).toBeOnTheScreen()
    expect(screen.queryByText('(opcional)')).toBeNull()
    expect(screen.getByRole('radio', { name: PESSOA_BRUNO.nome })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('radio', { name: PESSOA_CARLA.nome }))
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar solicitação' }))

    await screen.findByTestId('detalhe-da-solicitacao')
    expect(corpo(falsa)).toMatchObject({ aprovador_indicado_id: PESSOA_CARLA.id })
  })

  it('com muitos elegíveis, o campo abre com busca e manda o escolhido', async () => {
    const elegiveis = Array.from({ length: 30 }, (_, indice) => ({
      id: `0190a0b0-0000-7000-8000-${String(indice + 1).padStart(12, '0')}`,
      nome: `Aprovador ${indice + 1}`,
    }))
    const falsa = await abrirPedido(
      referenciasDoGasto({ precisa_indicar_aprovador: true, aprovadores_elegiveis: elegiveis }),
    )

    expect(screen.queryByRole('radio', { name: 'Aprovador 1' })).toBeNull()
    await fireEvent.press(
      screen.getByRole('button', { name: 'Aprovador indicado, Escolha quem vai decidir este pedido.' }),
    )
    await fireEvent.changeText(screen.getByLabelText('Buscar pessoa'), '27')
    await fireEvent.press(screen.getByRole('radio', { name: 'Aprovador 27' }))
    expect(screen.getByRole('button', { name: 'Aprovador indicado, Aprovador 27' })).toBeCollapsed()
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar solicitação' }))

    await screen.findByTestId('detalhe-da-solicitacao')
    expect(corpo(falsa)).toMatchObject({ aprovador_indicado_id: elegiveis[26]!.id })
  })

  it('sem escolha, envia mesmo assim e mostra o erro da API', async () => {
    const falsa = await abrirPedido(EXIGIDA, {
      [GASTOS]: erroDaApi(422, 'APROVADOR_NAO_INDICADO', 'Indique outro diretor para decidir este pedido.'),
    })

    await fireEvent.press(screen.getByRole('button', { name: 'Enviar solicitação' }))

    expect(await screen.findByText('Indique outro diretor para decidir este pedido.')).toBeOnTheScreen()
    expect(corpo(falsa)).not.toHaveProperty('aprovador_indicado_id')
  })

  it('com a lista vazia, avisa que ninguém está disponível', async () => {
    await abrirPedido(referenciasDoGasto({ precisa_indicar_aprovador: true, aprovadores_elegiveis: [] }))

    expect(screen.getByText('Ninguém disponível para indicar.')).toBeOnTheScreen()
  })

  it('sem a indicação exigida, o campo não aparece e o pedido não o leva', async () => {
    const falsa = await abrirPedido(referenciasDoGasto())

    expect(screen.queryByText('Aprovador indicado')).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar solicitação' }))

    await screen.findByTestId('detalhe-da-solicitacao')
    expect(corpo(falsa)).not.toHaveProperty('aprovador_indicado_id')
  })

  it('no complemento, sem a indicação exigida, o campo não aparece e o pedido não o leva', async () => {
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
    await fireEvent.changeText(screen.getByLabelText('Valor do item 1 (R$)'), '40')

    expect(screen.queryByText('Aprovador indicado')).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    await screen.findByText('Complemento solicitado.')
    const corpo = falsa.pedidos.find((p) => p.rota === complementos)?.corpo as Record<string, unknown>
    expect(corpo).not.toHaveProperty('aprovador_indicado_id')
  })
})
