import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  arquivosEnvioEstado,
  documentPickerEstado,
  imagePickerEstado,
  limparComprovantesFalsos,
} from '@/test/comprovantesFalsos'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import {
  CATEGORIA_MATERIAL,
  COTACAO_ACEITA,
  COTACOES,
  GASTOS,
  rotasDoFormulario,
  SETOR_BASE,
} from '@/test/formularioDoGastoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { rotasDeSaidas, saidaFalsa } from '@/test/saidasELancamentosFalso'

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

const FOTO = { uri: 'file:///tmp/orcamento.jpg', width: 1200, height: 900, fileName: 'orcamento.jpg' }
const OUTRA = { uri: 'file:///tmp/outro.jpg', width: 800, height: 600, fileName: 'outro.jpg' }

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
  imagePickerEstado.resultadoCamera = { canceled: false, assets: [FOTO] }
})

afterEach(() => {
  jest.restoreAllMocks()
})

function enviosNoCache(): string[] {
  return [...arquivosEnvioEstado.gravados.keys()].filter((k) => k.startsWith('file:///cache/envios/'))
}

function contar(falsa: ReturnType<typeof apiFinanceiroFalsa>, rota: string): number {
  return falsa.pedidos.filter((p) => p.rota === rota).length
}

async function abrirFormulario(extras: Record<string, Responder> = {}) {
  const falsa = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: ['ver_saidas', 'pedir_gasto'] }),
      ...rotasDeSaidas([saidaFalsa()]),
      ...rotasDoFormulario(extras),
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

describe('cotação do pedido de gasto (RF-170, RNF-17)', () => {
  it('com foto da câmera, envia a cotação antes do pedido e manda o id dela', async () => {
    const falsa = await abrirFormulario()

    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    expect(await screen.findByText('Cotação escolhida: orcamento.jpg')).toBeOnTheScreen()
    expect(enviosNoCache()).toHaveLength(1)
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar solicitação' }))

    await screen.findByTestId('detalhe-da-solicitacao')
    const rotas = falsa.pedidos.map((p) => p.rota)
    expect(rotas.indexOf(COTACOES)).toBeLessThan(rotas.indexOf(GASTOS))
    const cotacao = falsa.pedidos.find((p) => p.rota === COTACOES)
    const parte = cotacao?.camposMultipart?.arquivo as { name: string; type: string }
    expect(parte.name).toBe('orcamento.jpg')
    expect(parte.type).toBe('image/jpeg')
    expect(falsa.pedidos.find((p) => p.rota === GASTOS)?.corpo).toMatchObject({ cotacao_id: COTACAO_ACEITA })
    expect(enviosNoCache()).toEqual([])
  })

  it('com arquivo PDF ou pela galeria, a cotação é escolhida pelo mesmo componente', async () => {
    documentPickerEstado.resultado = {
      canceled: false,
      assets: [{ uri: 'file:///tmp/orc.pdf', name: 'orc.pdf', mimeType: 'application/pdf' }],
    }
    await abrirFormulario()

    await fireEvent.press(screen.getByRole('button', { name: 'Escolher arquivo' }))
    expect(await screen.findByText('Cotação escolhida: orc.pdf')).toBeOnTheScreen()
    imagePickerEstado.resultadoGaleria = { canceled: false, assets: [OUTRA] }
    await fireEvent.press(screen.getByRole('button', { name: 'Trocar' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Escolher da galeria' }))
    expect(await screen.findByText('Cotação escolhida: outro.jpg')).toBeOnTheScreen()
  })

  it('o erro de tipo ou tamanho da API vai abaixo da cotação, sem enviar o pedido', async () => {
    const falsa = await abrirFormulario({
      [COTACOES]: erroDaApi(400, 'VALIDATION_ERROR', 'Os dados enviados são inválidos.', {
        arquivo: ['Envie um PDF ou uma imagem de até 5 MB.'],
      }),
    })
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    await screen.findByText('Cotação escolhida: orcamento.jpg')

    await fireEvent.press(screen.getByRole('button', { name: 'Enviar solicitação' }))

    const campo = await screen.findByTestId('gasto-comprovante')
    expect(await within(campo).findByText('Envie um PDF ou uma imagem de até 5 MB.')).toBeOnTheScreen()
    expect(contar(falsa, GASTOS)).toBe(0)
  })

  it('numa nova tentativa com o mesmo arquivo, reaproveita a cotação aceita', async () => {
    let tentativas = 0
    const falsa = await abrirFormulario({
      [GASTOS]: () => {
        tentativas += 1
        return tentativas === 1
          ? erroDaApi(422, 'APROVADOR_NAO_INDICADO', 'Indique quem decide.')()
          : json(201, { id: '0190d000-0000-7000-8000-0000000005b1' })
      },
    })
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    await screen.findByText('Cotação escolhida: orcamento.jpg')

    await fireEvent.press(screen.getByRole('button', { name: 'Enviar solicitação' }))
    await screen.findByText('Indique quem decide.')
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar solicitação' }))

    await screen.findByTestId('detalhe-da-solicitacao')
    expect(contar(falsa, COTACOES)).toBe(1)
    const corpos = falsa.pedidos.filter((p) => p.rota === GASTOS).map((p) => p.corpo)
    expect(corpos).toHaveLength(2)
    const ids = corpos.map((corpo) => (corpo as { cotacao_id: string }).cotacao_id)
    expect(ids).toEqual([COTACAO_ACEITA, COTACAO_ACEITA])
  })

  it('depois de trocar o arquivo, a nova tentativa envia a cotação de novo', async () => {
    const falsa = await abrirFormulario({
      [GASTOS]: erroDaApi(422, 'APROVADOR_NAO_INDICADO', 'Indique quem decide.'),
    })
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    await screen.findByText('Cotação escolhida: orcamento.jpg')
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar solicitação' }))
    await screen.findByText('Indique quem decide.')

    imagePickerEstado.resultadoCamera = { canceled: false, assets: [OUTRA] }
    await fireEvent.press(screen.getByRole('button', { name: 'Trocar' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    await screen.findByText('Cotação escolhida: outro.jpg')
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar solicitação' }))

    await waitFor(() => expect(contar(falsa, COTACOES)).toBe(2))
  })

  it('apaga a cópia ao remover e ao sair da tela; manda o token e no-store', async () => {
    const falsa = await abrirFormulario()
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    await screen.findByText('Cotação escolhida: orcamento.jpg')
    await fireEvent.press(screen.getByRole('button', { name: 'Remover' }))
    expect(enviosNoCache()).toEqual([])

    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    await screen.findByText('Cotação escolhida: orcamento.jpg')
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    await fireEvent.press(await screen.findByTestId('descarte-confirmar'))
    await waitFor(() => expect(enviosNoCache()).toEqual([]))

    const doFormulario = falsa.fetch.mock.calls
      .map(([pedido]) => pedido)
      .filter((pedido) => new URL(pedido.url).pathname.includes('referencias-gastos'))
    expect(doFormulario.length).toBeGreaterThan(0)
    for (const pedido of doFormulario) {
      expect(pedido.headers.get('Authorization')).toBe('Bearer cma_guardado')
      expect(pedido.headers.get('Cache-Control')).toBe('no-store')
    }
  })

  it('a foto recuperada depois de o Android fechar o app vira a cotação escolhida', async () => {
    imagePickerEstado.resultadoPendente = { canceled: false, assets: [FOTO] }
    await abrirFormulario()

    expect(await screen.findByText('Cotação escolhida: orcamento.jpg')).toBeOnTheScreen()
    expect(enviosNoCache()).toHaveLength(1)
  })
})
