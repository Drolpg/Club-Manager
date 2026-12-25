// Reenviar um gasto contestado com outra cotação, ou com a primeira (RF-163, RF-170, RNF-17).
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import {
  abrirDetalhe,
  apiDoDetalhe,
  comando,
  CONTEUDO_DO_GASTO,
  ID_DA_SOLICITACAO,
  pedidosDe,
  versao,
} from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  arquivosEnvioEstado,
  imagePickerEstado,
  imagePickerFalso,
  limparComprovantesFalsos,
} from '@/test/comprovantesFalsos'
import { apiFinanceiroFalsa } from '@/test/financeiroFalso'
import { COTACAO_ACEITA, COTACOES, cotacaoAceita, referenciasDoGasto } from '@/test/formularioDoGastoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('node:crypto').randomUUID() }))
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

const FOTO = { uri: 'file:///tmp/nova.jpg', width: 1200, height: 900, fileName: 'nova.jpg' }
const MANTIDA = 'Cotação mantida: cotacao.pdf'
const ESCOLHIDA = 'Cotação escolhida: nova.jpg'
const ATUALIZADA = 'Pronto: a solicitação foi atualizada.'
const REENVIAR = comando('reenviar')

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

const enviosNoCache = () =>
  [...arquivosEnvioEstado.gravados.keys()].filter((uri) => uri.startsWith('file:///cache/envios/'))

function api(
  acao: 'reenviar' | 'editar' = 'reenviar',
  conteudo: Record<string, unknown> = {},
  extras: Record<string, Responder> = {},
) {
  const base = apiDoDetalhe(
    {
      situacao: acao === 'editar' ? 'APROVADA' : 'CONTESTADA',
      versoes: [versao({ conteudo: { ...CONTEUDO_DO_GASTO, ...conteudo } })],
      acoes: [acao],
    },
    {
      'GET /api/v1/financeiro/referencias-gastos/': () => json(200, referenciasDoGasto()),
      [COTACOES]: () => json(201, cotacaoAceita()),
      [REENVIAR]: () => json(200, {}),
      ...extras,
    },
  )
  // Só a API falsa do financeiro lê o envio de arquivo.
  return apiFinanceiroFalsa(base.rotas)
}

async function abrirFormulario(falsa: ReturnType<typeof api>, rotulo = 'Reenviar') {
  await abrirDetalhe(falsa)
  await fireEvent.press(await screen.findByRole('button', { name: rotulo }))
  await screen.findByLabelText('Descrição do item 1')
}

const tocar = (name: string) => fireEvent.press(screen.getByRole('button', { name }))

async function trocarPelaFoto() {
  await tocar('Trocar cotação')
  await tocar('Tirar foto')
  await screen.findByText(ESCOLHIDA)
}

const cotacoesReenviadas = (falsa: ReturnType<typeof api>) =>
  pedidosDe(falsa, REENVIAR).map(
    ({ corpo }) => (corpo as { conteudo: { cotacao_id: string } }).conteudo.cotacao_id,
  )

it('troca a cotação: envia o arquivo antes, manda o id novo e apaga a cópia', async () => {
  const falsa = api()
  await abrirFormulario(falsa)
  await trocarPelaFoto()
  expect(screen.queryByText(MANTIDA)).toBeNull()

  await tocar('Confirmar')

  expect(await screen.findByText(ATUALIZADA)).toBeOnTheScreen()
  const rotas = falsa.pedidos.map((pedido) => pedido.rota)
  expect(rotas.indexOf(COTACOES)).toBeGreaterThan(-1)
  expect(rotas.indexOf(COTACOES)).toBeLessThan(rotas.indexOf(REENVIAR))
  expect(cotacoesReenviadas(falsa)).toEqual([COTACAO_ACEITA])
  expect(enviosNoCache()).toEqual([])
})

it('uma solicitação sem cotação pode ganhar uma, também num complemento', async () => {
  const falsa = api('reenviar', {
    cotacao_id: null,
    cotacao_nome: '',
    saida_origem_id: '0190d000-0000-7000-8000-000000000001',
  })
  await abrirFormulario(falsa)
  expect(screen.getByText('Cotação (opcional)')).toBeOnTheScreen()
  await tocar('Tirar foto')
  await screen.findByText(ESCOLHIDA)

  await tocar('Confirmar')

  await screen.findByText(ATUALIZADA)
  expect(cotacoesReenviadas(falsa)).toEqual([COTACAO_ACEITA])
})

it('desistir da troca, antes ou depois de escolher, mantém a cotação da versão', async () => {
  const falsa = api()
  await abrirFormulario(falsa)
  await tocar('Trocar cotação')
  await tocar('Manter a cotação atual')
  expect(screen.queryByRole('button', { name: 'Tirar foto' })).toBeNull()
  await trocarPelaFoto()
  await tocar('Remover')
  expect(screen.getByText(MANTIDA)).toBeOnTheScreen()
  expect(enviosNoCache()).toEqual([])

  await tocar('Confirmar')

  await screen.findByText(ATUALIZADA)
  expect(pedidosDe(falsa, COTACOES)).toHaveLength(0)
  expect(cotacoesReenviadas(falsa)).toEqual([CONTEUDO_DO_GASTO.cotacao_id])
})

it('a recusa do arquivo vai abaixo da cotação, e a solicitação não é reenviada', async () => {
  const falsa = api('reenviar', {}, {
    [COTACOES]: erroDaApi(400, 'VALIDATION_ERROR', 'Os dados enviados são inválidos.', {
      arquivo: ['Envie um PDF ou uma imagem de até 5 MB.'],
    }),
  })
  await abrirFormulario(falsa)
  await trocarPelaFoto()

  await tocar('Confirmar')

  const campo = await screen.findByTestId('versao-comprovante')
  expect(await within(campo).findByText('Envie um PDF ou uma imagem de até 5 MB.')).toBeOnTheScreen()
  expect(pedidosDe(falsa, REENVIAR)).toHaveLength(0)
})

it('na nova tentativa com o mesmo arquivo, a cotação aceita não é enviada de novo', async () => {
  let tentativas = 0
  const falsa = api('reenviar', {}, {
    [REENVIAR]: () =>
      (tentativas += 1) === 1 ? erroDaApi(400, 'VALIDATION_ERROR', 'Confira.')() : json(200, {}),
  })
  await abrirFormulario(falsa)
  await trocarPelaFoto()

  await tocar('Confirmar')
  await screen.findByText('Confira os campos destacados.')
  expect(enviosNoCache()).toHaveLength(1)
  await tocar('Confirmar')

  await screen.findByText(ATUALIZADA)
  expect(pedidosDe(falsa, COTACOES)).toHaveLength(1)
  expect(cotacoesReenviadas(falsa)).toEqual([COTACAO_ACEITA, COTACAO_ACEITA])
})

it('sem resposta no envio do arquivo, a nova tentativa repete a chave', async () => {
  const chaves: (string | null)[] = []
  const falsa = api('reenviar', {}, {
    [COTACOES]: (pedido) => {
      chaves.push(pedido.headers.get('Idempotency-Key'))
      if (chaves.length === 1) return Promise.reject(new TypeError('Network request failed'))
      return json(201, cotacaoAceita())
    },
  })
  await abrirFormulario(falsa)
  await trocarPelaFoto()

  await tocar('Confirmar')
  await screen.findByText(/^O servidor não respondeu/)
  await tocar('Confirmar')

  await screen.findByText(ATUALIZADA)
  expect(chaves).toHaveLength(2)
  expect(chaves[0]).toBeTruthy()
  expect(chaves[1]).toBe(chaves[0])
})

it('dois toques seguidos enviam uma cotação e um reenvio só', async () => {
  const falsa = api()
  await abrirFormulario(falsa)
  await trocarPelaFoto()

  // O mesmo manipulador chamado duas vezes, antes de qualquer redesenho.
  const responde = screen.getByRole('button', { name: 'Confirmar' }).props.onStartShouldSetResponder as {
    testOnly_pressabilityConfig: () => { onPress: () => void }
  }
  const confirmar = responde.testOnly_pressabilityConfig().onPress
  await act(async () => {
    confirmar()
    confirmar()
  })

  await screen.findByText(ATUALIZADA)
  expect(pedidosDe(falsa, COTACOES)).toHaveLength(1)
  expect(pedidosDe(falsa, REENVIAR)).toHaveLength(1)
})

it('fechar o formulário apaga a cópia dele, e não a de outro', async () => {
  const deOutro = 'file:///cache/envios/de-outro-formulario.jpg'
  await abrirFormulario(api())
  await trocarPelaFoto()
  arquivosEnvioEstado.gravados.set(deOutro, 'outro' as never)

  await tocar('Fechar')
  await fireEvent.press(await screen.findByTestId('descarte-confirmar'))

  await waitFor(() => expect(enviosNoCache()).toEqual([deOutro]))
})

it('sair com a cotação nova escolhida pergunta antes', async () => {
  await abrirFormulario(api())
  await trocarPelaFoto()

  await fireEvent.press(screen.getByTestId('solicitacao-voltar'))

  expect(await screen.findByText('Descartar o que você preencheu?')).toBeOnTheScreen()
})

it('ao editar uma aprovada, a cotação continua só para leitura', async () => {
  await abrirFormulario(api('editar'), 'Editar')

  expect(screen.getByText(MANTIDA)).toBeOnTheScreen()
  expect(screen.queryByRole('button', { name: 'Trocar cotação' })).toBeNull()
})

it('a foto que o Android devolve depois de fechar o app reabre o reenvio com ela', async () => {
  await abrirFormulario(api())
  await tocar('Trocar cotação')
  imagePickerFalso.launchCameraAsync.mockImplementationOnce(() => new Promise<never>(() => undefined))
  await tocar('Tirar foto')
  await act(async () => void (await jest.advanceTimersByTimeAsync(500)))
  await screen.unmount()
  imagePickerEstado.resultadoPendente = { canceled: false, assets: [FOTO] }

  await abrirApp(api())
  await screen.findByText(/^Olá/)
  await act(async () => router.push(`/solicitacao/${ID_DA_SOLICITACAO}`))

  expect(await screen.findByText(ESCOLHIDA)).toBeOnTheScreen()
  expect(screen.getByRole('button', { name: 'Confirmar' })).toBeOnTheScreen()
})
