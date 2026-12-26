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
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  detalheDaSaidaFalso,
  rotasDeSaidas,
  rotasDoDetalheDaSaida,
  SAIDA_ID,
  saidaFalsa,
  type DetalheDaSaidaFalso,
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

const ENVIAR = `POST /api/v1/financeiro/saidas/${SAIDA_ID}/envios/`
const DETALHE = `GET /api/v1/financeiro/saidas/${SAIDA_ID}/`
const FOTO = { uri: 'file:///tmp/ted.jpg', width: 1200, height: 900, fileName: 'ted.jpg' }
const COMPLEMENTO = { id: '0190d000-0000-7000-8000-000000000041', valor: '30.00' }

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

function contar(falsa: ReturnType<typeof apiFinanceiroFalsa>, rota: string): number {
  return falsa.pedidos.filter((p) => p.rota === rota).length
}

// Abre a saída pela lista da aba Financeiro, como o usuário faz: a lista e o caixa ficam montados embaixo.
async function abrirPelaLista(detalhe: DetalheDaSaidaFalso, extras: Record<string, Responder> = {}) {
  const falsa = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: ['ver_saidas'] }),
      ...rotasDeSaidas([saidaFalsa()]),
      ...rotasDoDetalheDaSaida(detalhe),
      [ENVIAR]: () => json(201, detalheDaSaidaFalso({ situacao: 'RECURSO_ENVIADO' })),
      ...extras,
    }),
  )
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
  await fireEvent.press(await screen.findByRole('tab', { name: 'Saídas' }))
  await fireEvent.press(await screen.findByTestId(`saida-${SAIDA_ID}`))
  await fireEvent.press(await screen.findByRole('button', { name: 'Enviar recurso' }))
  return falsa
}

describe('enviar recurso (RF-075, RF-128, RF-170)', () => {
  it('com foto da câmera, envia multipart com o valor em texto e o comprovante reduzido', async () => {
    imagePickerEstado.resultadoCamera = { canceled: false, assets: [FOTO] }
    const falsa = await abrirPelaLista(detalheDaSaidaFalso({ acoes: ['enviar_recurso'] }))
    const [detalhes, listas, caixas] = [
      contar(falsa, DETALHE),
      contar(falsa, 'GET /api/v1/financeiro/saidas/'),
      contar(falsa, 'GET /api/v1/financeiro/caixa/'),
    ]

    await fireEvent.changeText(screen.getByLabelText('Valor enviado (R$)'), '1.300,50')
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    expect(await screen.findByText('Comprovante escolhido: ted.jpg')).toBeOnTheScreen()
    expect(enviosNoCache()).toHaveLength(1)
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('Pronto: a saída foi atualizada.')).toBeOnTheScreen()
    const pedido = falsa.pedidos.find((p) => p.rota === ENVIAR)
    expect(pedido?.camposMultipart).toMatchObject({ valor: '1300.50' })
    expect(pedido?.camposMultipart).not.toHaveProperty('complemento_id')
    const parte = pedido?.camposMultipart?.comprovante as { name: string; type: string }
    expect(parte.name).toBe('ted.jpg')
    expect(parte.type).toBe('image/jpeg')
    expect(enviosNoCache()).toEqual([])
    expect(screen.queryByLabelText('Valor enviado (R$)')).toBeNull()
    await waitFor(() => expect(contar(falsa, DETALHE)).toBeGreaterThan(detalhes))
    await waitFor(() => expect(contar(falsa, 'GET /api/v1/financeiro/saidas/')).toBeGreaterThan(listas))
    await waitFor(() => expect(contar(falsa, 'GET /api/v1/financeiro/caixa/')).toBeGreaterThan(caixas))
  })

  it('com o complemento a enviar, mostra o valor só para leitura e envia o complemento_id dele', async () => {
    documentPickerEstado.resultado = {
      canceled: false,
      assets: [{ uri: 'file:///tmp/ted.pdf', name: 'ted.pdf', mimeType: 'application/pdf' }],
    }
    const falsa = await abrirPelaLista(
      detalheDaSaidaFalso({
        situacao: 'EM_CONFERENCIA',
        acoes: ['enviar_recurso'],
        complemento_a_enviar: COMPLEMENTO,
      }),
    )

    expect(screen.getByText('Complemento aprovado: R$ 30,00')).toBeOnTheScreen()
    await fireEvent.changeText(screen.getByLabelText('Valor enviado (R$)'), '30')
    await fireEvent.press(screen.getByRole('button', { name: 'Escolher arquivo' }))
    expect(await screen.findByText('Comprovante escolhido: ted.pdf')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    await screen.findByText('Pronto: a saída foi atualizada.')
    const pedido = falsa.pedidos.find((p) => p.rota === ENVIAR)
    expect(pedido?.camposMultipart).toMatchObject({ valor: '30', complemento_id: COMPLEMENTO.id })
    const parte = pedido?.camposMultipart?.comprovante as { type: string } | undefined
    expect(parte?.type).toBe('application/pdf')
  })

  it('sem comprovante, o pedido sai e o erro do campo vem da API', async () => {
    const falsa = await abrirPelaLista(detalheDaSaidaFalso({ acoes: ['enviar_recurso'] }), {
      [ENVIAR]: erroDaApi(400, 'VALIDATION_ERROR', 'Dados inválidos.', {
        comprovante: ['Anexe o comprovante da transferência realizada.'],
      }),
    })

    await fireEvent.changeText(screen.getByLabelText('Valor enviado (R$)'), '300')
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    const campo = await screen.findByTestId('saida-envio-comprovante')
    const erro = 'Anexe o comprovante da transferência realizada.'
    expect(await within(campo).findByText(erro)).toBeOnTheScreen()
    const pedido = falsa.pedidos.find((p) => p.rota === ENVIAR)
    expect(pedido?.camposMultipart).toMatchObject({ valor: '300' })
    expect(pedido?.camposMultipart).not.toHaveProperty('comprovante')
    expect(screen.getByLabelText('Valor enviado (R$)').props.value).toBe('300')
  })

  it('um 422 mostra o texto da API e consulta o detalhe de novo', async () => {
    const falsa = await abrirPelaLista(detalheDaSaidaFalso({ acoes: ['enviar_recurso'] }), {
      [ENVIAR]: erroDaApi(422, 'NAO_AGUARDA_ENVIO', 'Esta saída não aguarda envio de recurso no momento.'),
    })
    const detalhes = contar(falsa, DETALHE)

    await fireEvent.changeText(screen.getByLabelText('Valor enviado (R$)'), '300')
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('Esta saída não aguarda envio de recurso no momento.')).toBeOnTheScreen()
    await waitFor(() => expect(contar(falsa, DETALHE)).toBeGreaterThan(detalhes))
  })

  it('um 403 mostra o texto e reconsulta as ações gerais', async () => {
    const falsa = await abrirPelaLista(detalheDaSaidaFalso({ acoes: ['enviar_recurso'] }), {
      [ENVIAR]: erroDaApi(403, 'PERMISSION_DENIED'),
    })
    const acoes = contar(falsa, 'GET /api/v1/financeiro/acoes/')

    await fireEvent.changeText(screen.getByLabelText('Valor enviado (R$)'), '300')
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(contar(falsa, 'GET /api/v1/financeiro/acoes/')).toBeGreaterThan(acoes))
  })

  it('Fechar descarta o formulário e apaga a cópia do comprovante', async () => {
    imagePickerEstado.resultadoCamera = { canceled: false, assets: [FOTO] }
    await abrirPelaLista(detalheDaSaidaFalso({ acoes: ['enviar_recurso'] }))

    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    await screen.findByText('Comprovante escolhido: ted.jpg')
    await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }))
    await fireEvent.press(await screen.findByTestId('descarte-confirmar'))

    await waitFor(() => expect(enviosNoCache()).toEqual([]))
    expect(screen.queryByLabelText('Valor enviado (R$)')).toBeNull()
  })

  it('sem a permissão da câmera, avisa e oferece galeria e arquivo', async () => {
    imagePickerEstado.permissaoCamera = false
    await abrirPelaLista(detalheDaSaidaFalso({ acoes: ['enviar_recurso'] }))

    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    expect(
      await screen.findByText('Sem a permissão da câmera. Escolha da galeria ou um arquivo.'),
    ).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Abrir configurações' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Escolher da galeria' })).toBeOnTheScreen()
  })

  it('aberto direto pela rota também envia (sem a lista montada)', async () => {
    imagePickerEstado.resultadoCamera = { canceled: false, assets: [FOTO] }
    const falsa = apiFinanceiroFalsa(
      rotasBaseFinanceiro({
        ...rotasDoDetalheDaSaida(detalheDaSaidaFalso({ acoes: ['enviar_recurso'] })),
        [ENVIAR]: () => json(201, detalheDaSaidaFalso()),
      }),
    )
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    await act(async () => router.push(`/saida/${SAIDA_ID}`))
    await fireEvent.press(await screen.findByRole('button', { name: 'Enviar recurso' }))
    await fireEvent.changeText(screen.getByLabelText('Valor enviado (R$)'), '300')
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    await screen.findByText('Comprovante escolhido: ted.jpg')
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))
    expect(await screen.findByText('Pronto: a saída foi atualizada.')).toBeOnTheScreen()
  })
})
