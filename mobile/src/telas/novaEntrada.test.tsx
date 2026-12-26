import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'
import { Alert } from 'react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  arquivosEnvioEstado,
  documentPickerEstado,
  imagePickerEstado,
  imagePickerFalso,
  limparComprovantesFalsos,
} from '@/test/comprovantesFalsos'
import { CATEGORIA_PATROCINIO, entradaFalsa, rotasDeEntradas } from '@/test/entradasERecorrenciasFalso'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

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

const REGISTRAR = 'POST /api/v1/financeiro/entradas/'
const ENTRADAS = 'GET /api/v1/financeiro/entradas/'
const FOTO = { uri: 'file:///tmp/foto.jpg', width: 1200, height: 900, fileName: 'foto.jpg' }

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

function enviosNoCache(): string[] {
  return [...arquivosEnvioEstado.gravados.keys()].filter((k) => k.startsWith('file:///cache/envios/'))
}

function criarApi(extras: Record<string, Responder> = {}) {
  return apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: ['ver_entradas', 'registrar_entrada'] }),
      ...rotasDeEntradas([]),
      [REGISTRAR]: () => json(201, entradaFalsa()),
      ...extras,
    }),
  )
}

// Abre "Nova entrada" pelo botão da área Entradas, como o usuário faz.
async function abrirNovaEntrada(falsa: ReturnType<typeof apiFinanceiroFalsa>) {
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
  await fireEvent.press(await screen.findByRole('tab', { name: 'Entradas' }))
  await fireEvent.press(await screen.findByRole('button', { name: 'Nova entrada' }))
  await screen.findByRole('header', { name: 'Nova entrada' })
  await screen.findByRole('radio', { name: CATEGORIA_PATROCINIO.nome })
}

async function preencher() {
  await fireEvent.press(screen.getByRole('radio', { name: CATEGORIA_PATROCINIO.nome }))
  await fireEvent.changeText(screen.getByLabelText('Valor (R$)'), '1.500,50')
  await fireEvent.changeText(screen.getByLabelText('Data'), '05/12/2026')
  await fireEvent.changeText(screen.getByLabelText('Origem'), 'Patrocínio da padaria')
  await fireEvent.changeText(screen.getByLabelText('Evidência em texto'), 'Contrato assinado.')
}

describe('registrar nova entrada (RF-071, RF-170)', () => {
  it('só mostra Nova entrada quando a API devolve registrar_entrada (ADR-026)', async () => {
    const falsa = criarApi({ 'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: ['ver_entradas'] }) })
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
    await fireEvent.press(await screen.findByRole('tab', { name: 'Entradas' }))
    expect(await screen.findByText('Nenhuma entrada encontrada.')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Nova entrada' })).toBeNull()
  })

  it('sugere a data de hoje e envia JSON sem arquivo, limpa o formulário e atualiza a lista', async () => {
    const falsa = criarApi()
    await abrirNovaEntrada(falsa)
    expect(screen.getByLabelText('Data').props.value).toMatch(/^\d{2}\/\d{2}\/\d{4}$/)
    const listas = falsa.pedidos.filter((p) => p.rota === ENTRADAS).length

    await preencher()
    await fireEvent.press(screen.getByRole('button', { name: 'Registrar entrada' }))

    expect(await screen.findByText('Entrada registrada.')).toBeOnTheScreen()
    const pedido = falsa.pedidos.find((p) => p.rota === REGISTRAR)
    expect(pedido?.tipoConteudo).toContain('application/json')
    expect(pedido?.corpo).toEqual({
      categoria_id: CATEGORIA_PATROCINIO.id,
      valor: '1500.50',
      data: '2026-12-05',
      origem: 'Patrocínio da padaria',
      evidencia_texto: 'Contrato assinado.',
    })
    expect(screen.getByLabelText('Valor (R$)').props.value).toBe('')
    expect(screen.getByLabelText('Origem').props.value).toBe('')
    expect(screen.getByLabelText('Evidência em texto').props.value).toBe('')
    expect(screen.getByRole('radio', { name: CATEGORIA_PATROCINIO.nome }).props.accessibilityState).toEqual({
      checked: false,
    })
    await waitFor(() =>
      expect(falsa.pedidos.filter((p) => p.rota === ENTRADAS).length).toBeGreaterThan(listas),
    )
  })

  it('com foto da câmera, envia multipart com o comprovante reduzido e apaga só essa cópia depois', async () => {
    imagePickerEstado.resultadoCamera = { canceled: false, assets: [FOTO] }
    const falsa = criarApi()
    await abrirNovaEntrada(falsa)

    await preencher()
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    expect(await screen.findByText('Comprovante escolhido: foto.jpg')).toBeOnTheScreen()
    expect(imagePickerEstado.pediuPermissaoCamera).toBe(1)
    expect(enviosNoCache()).toHaveLength(1)

    await fireEvent.press(screen.getByRole('button', { name: 'Registrar entrada' }))
    expect(await screen.findByText('Entrada registrada.')).toBeOnTheScreen()

    const pedido = falsa.pedidos.find((p) => p.rota === REGISTRAR)
    expect(pedido?.camposMultipart).toMatchObject({
      categoria_id: CATEGORIA_PATROCINIO.id,
      valor: '1500.50',
      data: '2026-12-05',
      origem: 'Patrocínio da padaria',
      evidencia_texto: 'Contrato assinado.',
    })
    const parte = pedido?.camposMultipart?.comprovante as { name: string; type: string }
    expect(parte.name).toBe('foto.jpg')
    expect(parte.type).toBe('image/jpeg')
    expect(enviosNoCache()).toEqual([])
    expect(arquivosEnvioEstado.apagadas).not.toContain('file:///cache/envios')
    expect(screen.queryByText('Comprovante escolhido: foto.jpg')).toBeNull()
  })

  it('mostra no campo o erro da API quando não há evidência nem comprovante', async () => {
    await abrirNovaEntrada(
      criarApi({
        [REGISTRAR]: erroDaApi(400, 'VALIDATION_ERROR', 'Dados inválidos.', {
          evidencia_texto: ['Informe a evidência em texto ou anexe o comprovante.'],
        }),
      }),
    )

    await fireEvent.press(screen.getByRole('radio', { name: CATEGORIA_PATROCINIO.nome }))
    await fireEvent.changeText(screen.getByLabelText('Valor (R$)'), '10')
    await fireEvent.press(screen.getByRole('button', { name: 'Registrar entrada' }))

    expect(await screen.findByText('Informe a evidência em texto ou anexe o comprovante.')).toBeOnTheScreen()
    expect(screen.getByText('Confira os campos destacados.')).toBeOnTheScreen()
    expect(screen.getByLabelText('Valor (R$)').props.value).toBe('10')
  })

  it('escolhe da galeria, troca por um PDF do aparelho apagando o anterior e remove', async () => {
    imagePickerEstado.resultadoGaleria = { canceled: false, assets: [{ ...FOTO, fileName: 'galeria.png' }] }
    documentPickerEstado.resultado = {
      canceled: false,
      assets: [{ uri: 'file:///tmp/recibo.pdf', name: 'recibo.pdf', mimeType: 'application/pdf' }],
    }
    await abrirNovaEntrada(criarApi())

    await fireEvent.press(screen.getByRole('button', { name: 'Escolher da galeria' }))
    expect(await screen.findByText('Comprovante escolhido: galeria.jpg')).toBeOnTheScreen()
    const primeiro = enviosNoCache()
    expect(primeiro).toHaveLength(1)

    await fireEvent.press(screen.getByRole('button', { name: 'Trocar' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Escolher arquivo' }))
    expect(await screen.findByText('Comprovante escolhido: recibo.pdf')).toBeOnTheScreen()
    expect(enviosNoCache()).toHaveLength(1)
    expect(enviosNoCache()).not.toEqual(primeiro)

    await fireEvent.press(screen.getByRole('button', { name: 'Remover' }))
    expect(enviosNoCache()).toEqual([])
    expect(screen.getByRole('button', { name: 'Tirar foto' })).toBeOnTheScreen()
  })

  it('sem a permissão da câmera, avisa e oferece galeria e arquivo', async () => {
    imagePickerEstado.permissaoCamera = false
    await abrirNovaEntrada(criarApi())

    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    expect(
      await screen.findByText('Sem a permissão da câmera. Escolha da galeria ou um arquivo.'),
    ).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Escolher da galeria' })).toBeOnTheScreen()
  })

  it('ao abrir, recupera a foto pendente da câmera encerrada pelo Android', async () => {
    imagePickerEstado.resultadoPendente = { canceled: false, assets: [{ ...FOTO, fileName: 'perdida.jpg' }] }
    await abrirNovaEntrada(criarApi())

    expect(await screen.findByText('Comprovante escolhido: perdida.jpg')).toBeOnTheScreen()
    expect(imagePickerFalso.getPendingResultAsync).toHaveBeenCalled()
  })

  it('ao abrir, avisa quando a foto pendente não chegou', async () => {
    imagePickerEstado.resultadoPendente = { code: 'ERR_CAMERA', message: 'perdida' }
    await abrirNovaEntrada(criarApi())

    expect(await screen.findByText('A foto não chegou. Tente de novo.')).toBeOnTheScreen()
  })

  it('Voltar pergunta e, confirmado, descarta o digitado e apaga o comprovante temporário', async () => {
    const alerta = jest.spyOn(Alert, 'alert')
    imagePickerEstado.resultadoCamera = { canceled: false, assets: [FOTO] }
    await abrirNovaEntrada(criarApi())

    await preencher()
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    await screen.findByText('Comprovante escolhido: foto.jpg')
    expect(enviosNoCache()).toHaveLength(1)

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    await fireEvent.press(await screen.findByTestId('descarte-confirmar'))
    expect(await screen.findByTestId('entradas-lista')).toBeOnTheScreen()
    await waitFor(() => expect(enviosNoCache()).toEqual([]))
    expect(alerta).not.toHaveBeenCalled()

    await act(async () => router.push('/entrada/nova'))
    expect(await screen.findByLabelText('Origem')).toBeOnTheScreen()
    expect(screen.getByLabelText('Origem').props.value).toBe('')
  })
})
