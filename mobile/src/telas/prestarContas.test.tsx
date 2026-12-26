import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  arquivosEnvioEstado,
  documentPickerEstado,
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

const PRESTAR = `POST /api/v1/financeiro/saidas/${SAIDA_ID}/prestacoes/`

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrirPrestacao(extras: Record<string, Responder> = {}) {
  const falsa = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      ...rotasDoDetalheDaSaida(
        detalheDaSaidaFalso({ situacao: 'RECURSO_ENVIADO', acoes: ['prestar_contas'] }),
      ),
      [PRESTAR]: () => json(201, detalheDaSaidaFalso({ situacao: 'EM_CONFERENCIA' })),
      ...extras,
    }),
  )
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(`/saida/${SAIDA_ID}`))
  await fireEvent.press(await screen.findByRole('button', { name: 'Prestar contas' }))
  return falsa
}

describe('prestar contas (RF-076, RF-170)', () => {
  it('sem comprovante, envia JSON com o valor em texto e a descrição', async () => {
    const falsa = await abrirPrestacao()

    await fireEvent.changeText(screen.getByLabelText('Total gasto (R$)'), '250,00')
    await fireEvent.changeText(screen.getByLabelText('Descrição ou justificativa'), 'Nota do fretamento')
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('Pronto: a saída foi atualizada.')).toBeOnTheScreen()
    const pedido = falsa.pedidos.find((p) => p.rota === PRESTAR)
    expect(pedido?.tipoConteudo).toContain('application/json')
    expect(pedido?.corpo).toEqual({ valor: '250.00', descricao: 'Nota do fretamento' })
  })

  it('com arquivo, envia multipart com o comprovante e apaga a cópia depois', async () => {
    documentPickerEstado.resultado = {
      canceled: false,
      assets: [{ uri: 'file:///tmp/nota.pdf', name: 'nota.pdf', mimeType: 'application/pdf' }],
    }
    const falsa = await abrirPrestacao()

    await fireEvent.changeText(screen.getByLabelText('Total gasto (R$)'), '250')
    await fireEvent.press(screen.getByRole('button', { name: 'Escolher arquivo' }))
    expect(await screen.findByText('Comprovante escolhido: nota.pdf')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    await screen.findByText('Pronto: a saída foi atualizada.')
    const pedido = falsa.pedidos.find((p) => p.rota === PRESTAR)
    expect(pedido?.camposMultipart).toMatchObject({ valor: '250', descricao: '' })
    const parte = pedido?.camposMultipart?.comprovante as { name: string } | undefined
    expect(parte?.name).toBe('nota.pdf')
    expect([...arquivosEnvioEstado.gravados.keys()].filter((k) => k.includes('/envios/'))).toEqual([])
  })

  it('sem comprovante nem descrição, mostra o erro do campo vindo da API', async () => {
    await abrirPrestacao({
      [PRESTAR]: erroDaApi(400, 'VALIDATION_ERROR', 'Dados inválidos.', {
        comprovante: ['Anexe o comprovante ou descreva a despesa realizada.'],
      }),
    })

    await fireEvent.changeText(screen.getByLabelText('Total gasto (R$)'), '250')
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    const campo = await screen.findByTestId('saida-prestacao-comprovante')
    expect(
      await within(campo).findByText('Anexe o comprovante ou descreva a despesa realizada.'),
    ).toBeOnTheScreen()
    expect(screen.getByText('Confira os campos destacados.')).toBeOnTheScreen()
  })

  it('limita a descrição a 1000 caracteres', async () => {
    await abrirPrestacao()

    expect(screen.getByLabelText('Descrição ou justificativa').props.maxLength).toBe(1000)
  })
})
