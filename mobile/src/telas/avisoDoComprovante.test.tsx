// Quem anexa um comprovante lê, antes de escolher o arquivo, o aviso para cobrir CPF, agência e conta
// (RF-186). Cotação e documento não são comprovantes: lá o aviso não aparece.
import { act, fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { abrirDetalhe, apiDoDetalhe, CONTEUDO_DO_GASTO, versao } from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { imagePickerEstado, limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import {
  apiDeDocumentos,
  DETALHE_DO_DOCUMENTO,
  detalheDoDocumento,
  documentoDaLista,
  ID_DO_DOCUMENTO,
  LISTA_DE_DOCUMENTOS,
  paginaDeDocumentos,
} from '@/test/documentosFalsos'
import { rotasDeEntradas } from '@/test/entradasERecorrenciasFalso'
import { apiFinanceiroFalsa, detalheDaCobranca, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { referenciasDoGasto, rotasDoFormulario } from '@/test/formularioDoGastoFalso'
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

const AVISO =
  'Antes de anexar, cubra CPF, agência e conta, seus ou de outra pessoa. Deixe à vista a data, o valor, ' +
  'quem recebeu e o código da transação. O sistema não cobre nada, e o arquivo enviado não pode ser ' +
  'apagado nem trocado.'
const BOTOES = ['Tirar foto', 'Escolher da galeria', 'Escolher arquivo']
const FOTO = { uri: 'file:///tmp/recibo.jpg', width: 1200, height: 900, fileName: 'recibo.jpg' }
const COBRANCA_ID = '0190e000-0000-7000-8000-000000000101'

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

const tocar = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }))

async function irPara(caminho: string) {
  await screen.findByText(/^Olá/)
  await act(async () => router.push(caminho as never))
}

/** Os textos do aviso e dos botões, na ordem em que a tela os mostra e o leitor de tela os lê. */
function avisoEBotoes() {
  return screen
    .queryAllByText(/^(Antes de anexar, .*|Tirar foto|Escolher da galeria|Escolher arquivo)$/)
    .map((elemento) => elemento.props.children as string)
}

async function abrirPagamento() {
  await abrirApp(
    apiFinanceiroFalsa(
      rotasBaseFinanceiro({
        [`GET /api/v1/financeiro/cobrancas/${COBRANCA_ID}/`]: () =>
          json(200, detalheDaCobranca({ id: COBRANCA_ID })),
        [`GET /api/v1/financeiro/cobrancas/${COBRANCA_ID}/historico/`]: () => json(200, []),
        'GET /api/v1/financeiro/pessoas/': () => json(200, []),
      }),
    ),
  )
  await irPara(`/cobranca/${COBRANCA_ID}`)
  await tocar('Registrar pagamento')
}

async function abrirNovaEntrada() {
  await abrirApp(
    apiFinanceiroFalsa(
      rotasBaseFinanceiro({
        'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: ['ver_entradas', 'registrar_entrada'] }),
        ...rotasDeEntradas([]),
      }),
    ),
  )
  await irPara('/entrada/nova')
}

async function abrirAcaoDaSaida(acao: string, situacao: string, botao: string) {
  const detalhe = detalheDaSaidaFalso({ situacao, acoes: [acao] } as never)
  await abrirApp(apiFinanceiroFalsa(rotasBaseFinanceiro(rotasDoDetalheDaSaida(detalhe))))
  await irPara(`/saida/${SAIDA_ID}`)
  await tocar(botao)
}

describe('em cada ponto de anexar um comprovante, antes dos botões de escolha', () => {
  it.each([
    ['o pagamento da cobrança', abrirPagamento],
    ['a entrada', abrirNovaEntrada],
    [
      'o envio do recurso',
      () => abrirAcaoDaSaida('enviar_recurso', 'AGUARDANDO_ENVIO', 'Enviar recurso'),
    ],
    [
      'a prestação de contas',
      () => abrirAcaoDaSaida('prestar_contas', 'RECURSO_ENVIADO', 'Prestar contas'),
    ],
    ['a devolução', () => abrirAcaoDaSaida('devolver_sobra', 'EM_CONFERENCIA', 'Devolver sobra')],
  ])('%s', async (_ponto, abrir) => {
    await abrir()
    await screen.findByRole('button', { name: 'Tirar foto' })
    expect(avisoEBotoes()).toEqual([AVISO, ...BOTOES])

    // Escolhido o arquivo, os botões saem e o aviso sai com eles; ao trocar, os dois voltam.
    await tocar('Tirar foto')
    await screen.findByText('Comprovante escolhido: recibo.jpg')
    expect(avisoEBotoes()).toEqual([])
    await tocar('Trocar')
    expect(avisoEBotoes()).toEqual([AVISO, ...BOTOES])
  })

  it('o pagamento em mão não tem comprovante nem aviso', async () => {
    await abrirPagamento()
    await fireEvent.press(await screen.findByTestId('pagamento-forma-em-mao'))
    expect(avisoEBotoes()).toEqual([])
  })
})

describe('onde o arquivo não é um comprovante, os botões aparecem sem o aviso', () => {
  async function abrirDocumentos() {
    await abrirApp(
      apiDeDocumentos(['ver_documentos', 'enviar_documento', 'registrar_ata'], {
        [LISTA_DE_DOCUMENTOS]: paginaDeDocumentos([documentoDaLista()]),
        [DETALHE_DO_DOCUMENTO]: () => json(200, detalheDoDocumento({ acoes: ['nova_versao'] })),
      }),
    )
    await tocar('Documentos')
  }

  it.each([
    [
      'a cotação do pedido de gasto',
      async () => {
        await abrirApp(
          apiFinanceiroFalsa(
            rotasBaseFinanceiro({
              'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: ['ver_saidas', 'pedir_gasto'] }),
              ...rotasDoFormulario(),
            }),
          ),
        )
        await irPara('/gasto/novo')
      },
    ],
    [
      'a cotação trocada ao reenviar o gasto',
      async () => {
        await abrirDetalhe(
          apiDoDetalhe(
            {
              situacao: 'CONTESTADA',
              versoes: [versao({ conteudo: CONTEUDO_DO_GASTO })],
              acoes: ['reenviar'],
            },
            { 'GET /api/v1/financeiro/referencias-gastos/': () => json(200, referenciasDoGasto()) },
          ),
        )
        await tocar('Reenviar')
        await tocar('Trocar cotação')
      },
    ],
    [
      'o documento novo',
      async () => {
        await abrirDocumentos()
        await tocar('Enviar documento')
      },
    ],
    [
      'a ata',
      async () => {
        await abrirDocumentos()
        await tocar('Registrar ata')
      },
    ],
    [
      'a nova versão do documento',
      async () => {
        await abrirDocumentos()
        await fireEvent.press(await screen.findByTestId(`documento-${ID_DO_DOCUMENTO}`))
        await fireEvent.press(await screen.findByTestId('documento-acao-nova_versao'))
      },
    ],
  ])('%s', async (_ponto, abrir) => {
    await abrir()
    await screen.findByRole('button', { name: 'Tirar foto' })
    expect(avisoEBotoes()).toEqual(BOTOES)
  })
})
