import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Linking } from 'react-native'

import { dataDeHoje } from '@/formatos/data'
import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  arquivosEnvioEstado,
  documentPickerEstado,
  documentPickerFalso,
  imageManipulatorEstado,
  imageManipulatorFalso,
  imagePickerEstado,
  imagePickerFalso,
  limparComprovantesFalsos,
} from '@/test/comprovantesFalsos'
import {
  apiFinanceiroFalsa,
  detalheDaCobranca,
  itemDeCobranca,
  PESSOA_BRUNO,
  PESSOA_CARLA,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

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

const ID = '0190e000-0000-7000-8000-000000000101'
const DETALHE = `GET /api/v1/financeiro/cobrancas/${ID}/`
const HISTORICO = `GET /api/v1/financeiro/cobrancas/${ID}/historico/`
const PAGAMENTOS = `POST /api/v1/financeiro/cobrancas/${ID}/pagamentos/`
const QUESTIONAR = `POST /api/v1/financeiro/cobrancas/${ID}/questionar/`
const JUSTIFICAR = `POST /api/v1/financeiro/cobrancas/${ID}/justificar-divida/`
const PESSOAS = 'GET /api/v1/financeiro/pessoas/'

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
      [PESSOAS]: () => json(200, [PESSOA_BRUNO, PESSOA_CARLA]),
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

describe('pagamento da cobrança e ações do devedor', () => {
  it(
    'preenche data de hoje, pede câmera só no toque e mostra Abrir configurações quando negada',
    async () => {
    const abrirConfig = jest.spyOn(Linking, 'openSettings').mockResolvedValue()
    imagePickerEstado.permissaoCamera = false

    await abrirDetalhe()
    expect(imagePickerEstado.pediuPermissaoCamera).toBe(0)

    await fireEvent.press(screen.getByRole('button', { name: 'Registrar pagamento' }))
    expect(screen.getByLabelText('Data do pagamento').props.value).toBe(dataDeHoje())
    expect(imagePickerEstado.pediuPermissaoCamera).toBe(0)

    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    expect(imagePickerEstado.pediuPermissaoCamera).toBe(1)
    expect(
      await screen.findByText('Sem a permissão da câmera. Escolha da galeria ou um arquivo.'),
    ).toBeOnTheScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Abrir configurações' }))
    expect(abrirConfig).toHaveBeenCalledTimes(1)
  })

  it(
    'tira foto, reduz para <= 2000 JPEG com nome .jpg, envia multipart, atualiza detalhe e limpa cache',
    async () => {
    imagePickerEstado.resultadoCamera = {
      canceled: false,
      assets: [{ uri: 'file:///tmp/cam.png', width: 4000, height: 3000, fileName: 'comprovante.png' }],
    }
    const atualizada = detalheDaCobranca({
      id: ID,
      situacao: 'EM_VALIDACAO',
      acoes: [],
    })
    let enviado = false
    const falsa = await abrirDetalhe({
      [DETALHE]: () => json(200, enviado ? atualizada : detalheDaCobranca({ id: ID })),
      [PAGAMENTOS]: () => {
        enviado = true
        return json(201, atualizada)
      },
    })

    await fireEvent.press(screen.getByRole('button', { name: 'Registrar pagamento' }))
    await fireEvent.changeText(screen.getByLabelText('Data do pagamento'), '09/12/2026')
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))

    expect(await screen.findByText('Comprovante escolhido: comprovante.jpg')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Trocar' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Remover' })).toBeOnTheScreen()

    expect(imageManipulatorEstado.operacoes).toHaveLength(1)
    expect(imageManipulatorEstado.operacoes[0]?.redimensionamento).toEqual({ width: 2000 })
    expect(imageManipulatorEstado.operacoes[0]?.opcoesSalvar).toEqual({ compress: 0.8, format: 'jpeg' })
    expect([...arquivosEnvioEstado.gravados.keys()].some((k) => k.startsWith('file:///cache/envios/'))).toBe(
      true,
    )

    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))
    expect(await screen.findByText('Pronto: a cobrança foi atualizada.')).toBeOnTheScreen()

    const pedido = falsa.pedidos.find((p) => p.rota === PAGAMENTOS)
    expect(pedido?.autorizacao).toBe('Bearer cma_guardado')
    expect(pedido?.camposMultipart?.forma).toBe('COMPROVANTE')
    expect(pedido?.camposMultipart?.data_pagamento).toBe('2026-12-09')
    expect(pedido?.camposMultipart?.comprovante).toMatchObject({
      name: 'comprovante.jpg',
      type: 'image/jpeg',
      bytes: new Uint8Array([0xff, 0xd8, 0xff]),
    })

    const restantes = [...arquivosEnvioEstado.gravados.keys()].filter((k) =>
      k.startsWith('file:///cache/envios/'),
    )
    expect(restantes).toEqual([])
    expect(await screen.findByText('Em validação')).toBeOnTheScreen()
  })

  it(
    'escolhe da galeria sem pedir câmera e escolhe PDF sem reduzir; erro no campo preserva comprovante',
    async () => {
    imagePickerEstado.resultadoGaleria = {
      canceled: false,
      assets: [{ uri: 'file:///tmp/gal.webp', width: 1200, height: 800, fileName: 'recibo.webp' }],
    }
    documentPickerEstado.resultado = {
      canceled: false,
      assets: [{ uri: 'file:///tmp/boleto.pdf', name: 'boleto.pdf', mimeType: 'application/pdf' }],
    }
    await abrirDetalhe({
      [PAGAMENTOS]: erroDaApi(400, 'VALIDATION_ERROR', 'Inválido', {
        comprovante: ['Envie PDF ou imagem suportada.'],
      }),
    })

    await fireEvent.press(screen.getByRole('button', { name: 'Registrar pagamento' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Escolher da galeria' }))
    expect(await screen.findByText('Comprovante escolhido: recibo.jpg')).toBeOnTheScreen()
    expect(imagePickerEstado.pediuPermissaoCamera).toBe(0)
    expect(imageManipulatorEstado.operacoes).toHaveLength(1)

    await fireEvent.press(screen.getByRole('button', { name: 'Trocar' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Escolher arquivo' }))
    expect(await screen.findByText('Comprovante escolhido: boleto.pdf')).toBeOnTheScreen()
    expect(documentPickerFalso.getDocumentAsync).toHaveBeenCalledTimes(1)
    expect(imageManipulatorEstado.operacoes).toHaveLength(1)

    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))
    expect(await screen.findByText('Envie PDF ou imagem suportada.')).toBeOnTheScreen()
    expect(screen.getByText('Comprovante escolhido: boleto.pdf')).toBeOnTheScreen()
  })

  it('paga em mão escolhendo recebedor da API e exibe erro RECEBEDOR_INVALIDO', async () => {
    const falsa = await abrirDetalhe({
      [PAGAMENTOS]: erroDaApi(422, 'RECEBEDOR_INVALIDO'),
    })

    await fireEvent.press(screen.getByRole('button', { name: 'Registrar pagamento' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Em mão' }))
    expect(await screen.findByRole('radio', { name: 'Bruno Tesoureiro' })).toBeOnTheScreen()
    expect(falsa.pedidos.find((p) => p.rota === PESSOAS)?.parametros.get('finalidade')).toBe('recebedor')

    await fireEvent.press(screen.getByRole('radio', { name: 'Bruno Tesoureiro' }))
    await fireEvent.changeText(screen.getByLabelText('Data do pagamento'), '08/12/2026')
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    expect(
      await screen.findByText('Escolha um recebedor ativo que não seja o próprio devedor.'),
    ).toBeOnTheScreen()
    expect(falsa.pedidos.find((p) => p.rota === PAGAMENTOS)?.corpo).toEqual({
      forma: 'EM_MAO',
      data_pagamento: '2026-12-08',
      recebedor_id: PESSOA_BRUNO.id,
    })
  })

  it('recupera foto pendente após o Android encerrar a atividade e avisa quando a foto falha', async () => {
    imagePickerEstado.resultadoPendente = {
      canceled: false,
      assets: [{ uri: 'file:///tmp/pendente.jpg', width: 2500, height: 1500, fileName: 'pendente.jpg' }],
    }
    await abrirDetalhe()
    expect(await screen.findByText('Comprovante escolhido: pendente.jpg')).toBeOnTheScreen()
    expect(imagePickerFalso.getPendingResultAsync).toHaveBeenCalled()
    expect(imageManipulatorFalso.ImageManipulator.manipulate).toHaveBeenCalledWith('file:///tmp/pendente.jpg')
  })

  it('mostra aviso quando a foto pendente volta com erro do sistema', async () => {
    imagePickerEstado.resultadoPendente = { code: 'ERR_CAMERA', message: 'lost' }
    await abrirDetalhe()
    expect(await screen.findByText('A foto não chegou. Tente de novo.')).toBeOnTheScreen()
  })

  it('envia questionamento e justificativa de dívida com corpo { texto }', async () => {
    const falsa = await abrirDetalhe({
      [DETALHE]: () => json(200, detalheDaCobranca({ id: ID, acoes: ['questionar', 'justificar_divida'] })),
      [QUESTIONAR]: () => json(200, detalheDaCobranca({ id: ID })),
      [JUSTIFICAR]: () => json(200, detalheDaCobranca({ id: ID })),
    })

    await fireEvent.press(screen.getByRole('button', { name: 'Questionar' }))
    await fireEvent.changeText(screen.getByLabelText('Justificativa'), 'Valor diverge do combinado.')
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))
    expect(await screen.findByText('Pronto: a cobrança foi atualizada.')).toBeOnTheScreen()
    expect(falsa.pedidos.find((p) => p.rota === QUESTIONAR)?.corpo).toEqual({
      texto: 'Valor diverge do combinado.',
    })

    await fireEvent.press(screen.getByRole('button', { name: 'Justificar dívida' }))
    await fireEvent.changeText(screen.getByLabelText('Justificativa'), 'Pagamento previsto na sexta.')
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))
    await waitFor(() =>
      expect(falsa.pedidos.find((p) => p.rota === JUSTIFICAR)?.corpo).toEqual({
        texto: 'Pagamento previsto na sexta.',
      }),
    )
  })
})
