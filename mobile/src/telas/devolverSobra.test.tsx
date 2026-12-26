import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  arquivosEnvioEstado,
  imagePickerEstado,
  limparComprovantesFalsos,
} from '@/test/comprovantesFalsos'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from '@/test/financeiroFalso'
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

const DEVOLVER = `POST /api/v1/financeiro/saidas/${SAIDA_ID}/devolucoes/`
const DETALHE = `GET /api/v1/financeiro/saidas/${SAIDA_ID}/`
const FOTO = { uri: 'file:///tmp/pix.jpg', width: 1200, height: 900, fileName: 'pix.jpg' }

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

function contar(falsa: ReturnType<typeof apiFinanceiroFalsa>, rota: string): number {
  return falsa.pedidos.filter((p) => p.rota === rota).length
}

function enviosNoCache(): string[] {
  return [...arquivosEnvioEstado.gravados.keys()].filter((k) => k.startsWith('file:///cache/envios/'))
}

async function abrirDevolucao(extras: Record<string, Responder> = {}) {
  const falsa = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      ...rotasDoDetalheDaSaida(
        detalheDaSaidaFalso({ situacao: 'EM_CONFERENCIA', acoes: ['devolver_sobra'] }),
      ),
      [DEVOLVER]: () => json(201, {}),
      ...extras,
    }),
  )
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(`/saida/${SAIDA_ID}`))
  await fireEvent.press(await screen.findByRole('button', { name: 'Devolver sobra' }))
  return falsa
}

describe('devolver a sobra (RF-078, RF-170)', () => {
  it('sem comprovante, envia JSON com o valor em texto, a evidência e a data vazia como null', async () => {
    const falsa = await abrirDevolucao()
    const detalhes = contar(falsa, DETALHE)

    await fireEvent.changeText(screen.getByLabelText('Valor devolvido (R$)'), '50,00')
    await fireEvent.changeText(screen.getByLabelText('Evidência em texto'), 'Pix de volta ao clube.')
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('Devolução registrada.')).toBeOnTheScreen()
    const pedido = falsa.pedidos.find((p) => p.rota === DEVOLVER)
    expect(pedido?.tipoConteudo).toContain('application/json')
    expect(pedido?.corpo).toEqual({ valor: '50.00', data: null, evidencia_texto: 'Pix de volta ao clube.' })
    expect(screen.queryByLabelText('Valor devolvido (R$)')).toBeNull()
    await waitFor(() => expect(contar(falsa, DETALHE)).toBeGreaterThan(detalhes))
  })

  it('sem comprovante e com data, envia a data no formato da API', async () => {
    const falsa = await abrirDevolucao()

    await fireEvent.changeText(screen.getByLabelText('Valor devolvido (R$)'), '50')
    await fireEvent.changeText(screen.getByLabelText('Data (opcional)'), '5/12/2026')
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    await screen.findByText('Devolução registrada.')
    expect(falsa.pedidos.find((p) => p.rota === DEVOLVER)?.corpo).toEqual({
      valor: '50',
      data: '2026-12-05',
      evidencia_texto: '',
    })
  })

  it('com foto, envia multipart sem a data vazia e apaga a cópia depois', async () => {
    imagePickerEstado.resultadoCamera = { canceled: false, assets: [FOTO] }
    const falsa = await abrirDevolucao()

    await fireEvent.changeText(screen.getByLabelText('Valor devolvido (R$)'), '50,00')
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    expect(await screen.findByText('Comprovante escolhido: pix.jpg')).toBeOnTheScreen()
    expect(enviosNoCache()).toHaveLength(1)
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('Devolução registrada.')).toBeOnTheScreen()
    const pedido = falsa.pedidos.find((p) => p.rota === DEVOLVER)
    expect(pedido?.camposMultipart).toMatchObject({ valor: '50.00', evidencia_texto: '' })
    expect(pedido?.camposMultipart).not.toHaveProperty('data')
    const parte = pedido?.camposMultipart?.comprovante as { name: string; type: string }
    expect(parte.name).toBe('pix.jpg')
    expect(parte.type).toBe('image/jpeg')
    expect(enviosNoCache()).toEqual([])
  })

  it('com foto e data, o multipart leva a data no formato da API', async () => {
    imagePickerEstado.resultadoCamera = { canceled: false, assets: [FOTO] }
    const falsa = await abrirDevolucao()

    await fireEvent.changeText(screen.getByLabelText('Valor devolvido (R$)'), '50')
    await fireEvent.changeText(screen.getByLabelText('Data (opcional)'), '05/12/2026')
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    await screen.findByText('Comprovante escolhido: pix.jpg')
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    await screen.findByText('Devolução registrada.')
    expect(falsa.pedidos.find((p) => p.rota === DEVOLVER)?.camposMultipart).toMatchObject({
      valor: '50',
      data: '2026-12-05',
    })
  })

  it('sem comprovante nem evidência, mostra o erro do campo vindo da API', async () => {
    const mensagem = 'Anexe o comprovante ou descreva a evidência da devolução.'
    await abrirDevolucao({
      [DEVOLVER]: erroDaApi(400, 'VALIDATION_ERROR', 'Dados inválidos.', { evidencia_texto: [mensagem] }),
    })

    await fireEvent.changeText(screen.getByLabelText('Valor devolvido (R$)'), '50')
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    const campo = await screen.findByTestId('saida-devolucao-evidencia')
    expect(campo).toBeOnTheScreen()
    expect(await screen.findByText(mensagem)).toBeOnTheScreen()
    expect(screen.getByText('Confira os campos destacados.')).toBeOnTheScreen()
  })

  it('limita a evidência a 1000 caracteres e mostra o comprovante como opcional', async () => {
    await abrirDevolucao()

    expect(screen.getByLabelText('Evidência em texto').props.maxLength).toBe(1000)
    const secao = screen.getByTestId('saida-devolucao-comprovante')
    expect(within(secao).getByText('Comprovante (opcional)')).toBeOnTheScreen()
  })
})
