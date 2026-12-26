import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'
import { Alert } from 'react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { recorrenciaFalsa, suspensaoFalsa } from '@/test/entradasERecorrenciasFalso'
import { apiFinanceiroFalsa, PESSOA_BRUNO, PESSOA_CARLA, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const CRIAR = 'POST /api/v1/financeiro/suspensoes/'
const PESSOAS = 'GET /api/v1/financeiro/pessoas/'
const RECORRENCIAS = 'GET /api/v1/financeiro/recorrencias/'
const REC_BRUNO = recorrenciaFalsa({ descricao: 'Mensalidade do Bruno' })
const REC_CARLA = recorrenciaFalsa({
  id: '0190f100-0000-7000-8000-000000000032',
  devedor: PESSOA_CARLA,
  descricao: 'Mensalidade da Carla',
})

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

function criarApi(extras: Record<string, Responder> = {}) {
  return apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: ['ver_suspensoes', 'criar_suspensao'] }),
      [PESSOAS]: () => json(200, [PESSOA_BRUNO, PESSOA_CARLA]),
      [RECORRENCIAS]: (pedido) => {
        const pessoa = new URL(pedido.url).searchParams.get('devedor_id')
        return json(200, [REC_BRUNO, REC_CARLA].filter((item) => item.devedor.id === pessoa))
      },
      [CRIAR]: () => json(201, suspensaoFalsa()),
      ...extras,
    }),
  )
}

async function abrirNova(falsa: ReturnType<typeof apiFinanceiroFalsa>) {
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push('/suspensao/nova'))
  expect(await screen.findByRole('header', { name: 'Nova suspensão' })).toBeOnTheScreen()
}

describe('nova suspensão (RF-064)', () => {
  it('escolhe a pessoa pela finalidade de suspensão e envia para todas as recorrências', async () => {
    const falsa = criarApi()
    await abrirNova(falsa)

    await fireEvent.press(await screen.findByRole('radio', { name: PESSOA_BRUNO.nome }))
    expect(falsa.pedidos.find((p) => p.rota === PESSOAS)?.parametros.get('finalidade')).toBe('suspensao')
    expect(await screen.findByRole('radio', { name: /^Mensalidade do Bruno, R\$/ })).toBeOnTheScreen()
    expect(screen.getByTestId('suspensao-recorrencia-todas').props.accessibilityState).toEqual({
      checked: true,
    })
    await fireEvent.changeText(screen.getByTestId('suspensao-inicio'), '10/12/2026')
    expect(screen.getByRole('button', { name: 'Suspender' }).props.accessibilityState.disabled).toBe(true)
    await fireEvent.changeText(screen.getByLabelText('Justificativa'), 'Viagem a trabalho.')
    await fireEvent.press(screen.getByRole('button', { name: 'Suspender' }))

    expect(await screen.findByText('Suspensão criada.')).toBeOnTheScreen()
    expect(falsa.pedidos.find((p) => p.rota === CRIAR)?.corpo).toEqual({
      diretor_id: PESSOA_BRUNO.id,
      recorrencia_id: null,
      inicio: '2026-12-10',
      fim: null,
      justificativa: 'Viagem a trabalho.',
    })
    expect(screen.getByLabelText('Justificativa').props.value).toBe('')
    expect(screen.queryByText(/diretor/i)).toBeNull()
  })

  it('consulta as recorrências da pessoa escolhida e limpa a escolhida ao trocar de pessoa', async () => {
    const falsa = criarApi()
    await abrirNova(falsa)
    expect(screen.queryByRole('radio', { name: 'Todas as recorrências da pessoa' })).toBeNull()

    await fireEvent.press(await screen.findByRole('radio', { name: PESSOA_BRUNO.nome }))
    await fireEvent.press(await screen.findByRole('radio', { name: /^Mensalidade do Bruno, R\$/ }))
    expect(falsa.pedidos.filter((p) => p.rota === RECORRENCIAS).at(-1)?.parametros.get('devedor_id')).toBe(
      PESSOA_BRUNO.id,
    )

    await fireEvent.press(screen.getByRole('radio', { name: PESSOA_CARLA.nome }))
    expect(await screen.findByRole('radio', { name: /^Mensalidade da Carla, R\$/ })).toBeOnTheScreen()
    expect(screen.queryByRole('radio', { name: /^Mensalidade do Bruno, R\$/ })).toBeNull()
    expect(screen.getByTestId('suspensao-recorrencia-todas').props.accessibilityState).toEqual({
      checked: true,
    })

    await fireEvent.press(screen.getByRole('radio', { name: /^Mensalidade da Carla, R\$/ }))
    await fireEvent.changeText(screen.getByTestId('suspensao-inicio'), '01/01/2027')
    await fireEvent.changeText(screen.getByLabelText('Fim (opcional)'), '31/01/2027')
    await fireEvent.changeText(screen.getByLabelText('Justificativa'), 'Licença.')
    await fireEvent.press(screen.getByRole('button', { name: 'Suspender' }))

    await screen.findByText('Suspensão criada.')
    expect(falsa.pedidos.find((p) => p.rota === CRIAR)?.corpo).toEqual({
      diretor_id: PESSOA_CARLA.id,
      recorrencia_id: REC_CARLA.id,
      inicio: '2027-01-01',
      fim: '2027-01-31',
      justificativa: 'Licença.',
    })
  })

  it('mostra o texto literal da API no campo da recorrência', async () => {
    await abrirNova(
      criarApi({
        [CRIAR]: erroDaApi(400, 'VALIDATION_ERROR', 'Dados inválidos.', {
          recorrencia_id: ['A recorrência informada não pertence a este diretor.'],
        }),
      }),
    )
    await fireEvent.press(await screen.findByRole('radio', { name: PESSOA_BRUNO.nome }))
    await fireEvent.changeText(screen.getByTestId('suspensao-inicio'), '10/12/2026')
    await fireEvent.changeText(screen.getByLabelText('Justificativa'), 'Teste.')
    await fireEvent.press(screen.getByRole('button', { name: 'Suspender' }))

    expect(await screen.findByText('A recorrência informada não pertence a este diretor.')).toBeOnTheScreen()
    expect(screen.getByLabelText('Justificativa').props.value).toBe('Teste.')
  })

  it('Voltar só descarta depois de perguntar, sem alerta do sistema', async () => {
    const alerta = jest.spyOn(Alert, 'alert')
    await abrirNova(criarApi())
    await fireEvent.changeText(screen.getByLabelText('Justificativa'), 'Rascunho.')
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    await fireEvent.press(await screen.findByTestId('descarte-confirmar'))
    expect(await screen.findByText(/^Olá/)).toBeOnTheScreen()
    expect(alerta).not.toHaveBeenCalled()
    await waitFor(() => expect(screen.queryByLabelText('Justificativa')).toBeNull())
  })
})
