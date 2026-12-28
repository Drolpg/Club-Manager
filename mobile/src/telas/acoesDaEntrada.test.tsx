import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { entradaFalsa, rotasDoDetalheDaEntrada } from '@/test/entradasERecorrenciasFalso'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const ID = '0190f000-0000-7000-8000-000000000201'
const DETALHE = `GET /api/v1/financeiro/entradas/${ID}/`
const MOTIVOS = 'GET /api/v1/aprovacoes/motivos/'
const ACOES = 'GET /api/v1/financeiro/acoes/'
const MOTIVO = { id: '0190a100-0000-7000-8000-000000000001', texto: 'Conferido no extrato' }

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrirComAcoes(acoes: string[], extras: Record<string, Responder> = {}) {
  const falsa = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      ...rotasDoDetalheDaEntrada(entradaFalsa({ id: ID, acoes })),
      [MOTIVOS]: () => json(200, [MOTIVO]),
      ...extras,
    }),
  )
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(`/entrada/${ID}`))
  await screen.findByTestId('acoes-da-entrada')
  return falsa
}

const contar = (falsa: ReturnType<typeof apiFinanceiroFalsa>, rota: string) =>
  falsa.pedidos.filter((p) => p.rota === rota).length

describe('ações da entrada (RF-072, RF-083, RN-011)', () => {
  it.each([
    ['validar', 'Validar entrada', 'financeiro.entrada_validar'],
    ['rejeitar', 'Rejeitar entrada', 'financeiro.entrada_rejeitar'],
  ])('%s envia o motivo e o texto opcional e atualiza o detalhe', async (acao, rotulo, tipo) => {
    const rota = `POST /api/v1/financeiro/entradas/${ID}/${acao}/`
    const falsa = await abrirComAcoes([acao], { [rota]: () => json(200, entradaFalsa({ id: ID })) })
    const antes = contar(falsa, DETALHE)

    await fireEvent.press(screen.getByRole('button', { name: rotulo }))
    await fireEvent.press(await screen.findByRole('radio', { name: MOTIVO.texto }))
    const motivos = falsa.pedidos.filter((p) => p.rota === MOTIVOS).at(-1)
    expect(motivos?.parametros.get('tipo_de_decisao')).toBe(tipo)
    expect(screen.getByRole('button', { name: 'Confirmar' }).props.accessibilityState.disabled).toBe(false)
    await fireEvent.changeText(screen.getByTestId(`entrada-texto-${acao}`), 'Tudo certo.')
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('Pronto: a entrada foi atualizada.')).toBeOnTheScreen()
    expect(falsa.pedidos.find((p) => p.rota === rota)?.corpo).toEqual({
      motivo_id: MOTIVO.id,
      texto: 'Tudo certo.',
    })
    expect(screen.queryByRole('button', { name: 'Confirmar' })).toBeNull()
    await waitFor(() => expect(contar(falsa, DETALHE)).toBeGreaterThan(antes))
  })

  it('estornar exige motivo e justificativa e envia { motivo_id, justificativa }', async () => {
    const rota = `POST /api/v1/financeiro/entradas/${ID}/estornar/`
    const falsa = await abrirComAcoes(['estornar'], { [rota]: () => json(201, {}) })

    await fireEvent.press(screen.getByRole('button', { name: 'Estornar entrada' }))
    await fireEvent.press(await screen.findByRole('radio', { name: MOTIVO.texto }))
    expect(falsa.pedidos.filter((p) => p.rota === MOTIVOS).at(-1)?.parametros.get('tipo_de_decisao')).toBe(
      'financeiro.estornar',
    )
    expect(screen.queryByTestId('entrada-texto-estornar')).toBeNull()
    expect(screen.getByRole('button', { name: 'Confirmar' }).props.accessibilityState.disabled).toBe(true)

    await fireEvent.changeText(screen.getByTestId('entrada-justificativa-estornar'), 'Lançada duas vezes.')
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('Pronto: a entrada foi atualizada.')).toBeOnTheScreen()
    expect(falsa.pedidos.find((p) => p.rota === rota)?.corpo).toEqual({
      motivo_id: MOTIVO.id,
      justificativa: 'Lançada duas vezes.',
    })
  })

  it('abre um formulário por vez e Fechar o recolhe', async () => {
    await abrirComAcoes(['validar', 'rejeitar'])

    await fireEvent.press(screen.getByRole('button', { name: 'Validar entrada' }))
    expect(await screen.findByTestId('entrada-texto-validar')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Rejeitar entrada' }))
    expect(await screen.findByTestId('entrada-texto-rejeitar')).toBeOnTheScreen()
    expect(screen.queryByTestId('entrada-texto-validar')).toBeNull()

    await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }))
    expect(screen.queryByTestId('entrada-texto-rejeitar')).toBeNull()
  })

  it('erro 400 mostra o motivo no campo', async () => {
    const rota = `POST /api/v1/financeiro/entradas/${ID}/validar/`
    await abrirComAcoes(['validar'], {
      [rota]: erroDaApi(400, 'VALIDATION_ERROR', 'Dados inválidos.', { texto: ['Texto longo demais.'] }),
    })

    await fireEvent.press(screen.getByRole('button', { name: 'Validar entrada' }))
    await fireEvent.press(await screen.findByRole('radio', { name: MOTIVO.texto }))
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('Texto longo demais.')).toBeOnTheScreen()
    expect(screen.getByText('Confira os campos destacados.')).toBeOnTheScreen()
  })

  it('erro 422 mostra o texto do código e consulta o detalhe de novo', async () => {
    const rota = `POST /api/v1/financeiro/entradas/${ID}/validar/`
    const falsa = await abrirComAcoes(['validar'], { [rota]: erroDaApi(422, 'REGISTRADOR_NAO_VALIDA') })
    const antes = contar(falsa, DETALHE)

    await fireEvent.press(screen.getByRole('button', { name: 'Validar entrada' }))
    await fireEvent.press(await screen.findByRole('radio', { name: MOTIVO.texto }))
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    const texto = 'Quem registrou a entrada não pode validá-la nem rejeitá-la.'
    expect(await screen.findByText(texto)).toBeOnTheScreen()
    await waitFor(() => expect(contar(falsa, DETALHE)).toBeGreaterThan(antes))
  })

  it('erro 403 mostra a falta de permissão e reconsulta as ações gerais', async () => {
    const rota = `POST /api/v1/financeiro/entradas/${ID}/rejeitar/`
    const falsa = await abrirComAcoes(['rejeitar'], { [rota]: erroDaApi(403, 'PERMISSION_DENIED') })
    const antes = contar(falsa, ACOES)

    await fireEvent.press(screen.getByRole('button', { name: 'Rejeitar entrada' }))
    await fireEvent.press(await screen.findByRole('radio', { name: MOTIVO.texto }))
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(contar(falsa, ACOES)).toBeGreaterThan(antes))
  })
})
