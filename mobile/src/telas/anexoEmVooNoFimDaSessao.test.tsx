// O arquivo que ainda está chegando quando a sessão acaba não vai para o cache nem ao visualizador (RNF-17,
// ADR-025). O corpo do download fica preso depois dos cabeçalhos, que é quando o cliente já aceitou a
// resposta.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'
import { Alert, AppState, type AppStateStatus } from 'react-native'

import { erroDaApi, json, semConteudo, type apiFalsa, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { abrirDetalhe, apiDoDetalhe, CONTEUDO_DO_GASTO, COTACAO, versao } from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { arquivosEnvioEstado, limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import {
  apiDeDocumentos,
  ARQUIVO_VIGENTE,
  DETALHE_DO_DOCUMENTO,
  detalheDoDocumento,
  ID_DO_DOCUMENTO,
} from '@/test/documentosFalsos'
import { entradaFalsa, rotasDoDetalheDaEntrada } from '@/test/entradasERecorrenciasFalso'
import {
  apiFinanceiroFalsa,
  detalheDaCobranca,
  PESSOA_BRUNO,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  detalheDaSaidaFalso,
  envioFalso,
  rotasDoDetalheDaSaida,
  SAIDA_ID,
} from '@/test/saidasELancamentosFalso'
import { SAIR_DO_APP } from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock(
  'expo-file-system',
  () => jest.requireActual('@/test/comprovantesFalsos').sistemaDeArquivosComEnviosFalso,
)
jest.mock('expo-crypto', () => ({ randomUUID: () => '0190a0b0-0000-4000-8000-00000000eeee' }))

const ID = '0190e000-0000-7000-8000-000000000101'
const PAGAMENTO = '0190f000-0000-7000-8000-000000000011'
const SESSAO = 'GET /api/v1/acesso/app/sessao/'
const BYTES = new Uint8Array([0x25, 0x50, 0x44, 0x46])

type Api = ReturnType<typeof apiFalsa>

/** Um download cujos cabeçalhos chegam na hora e o corpo só quando `soltar` é chamado. */
function downloadPreso() {
  let entregar: () => void = () => undefined
  const lido = jest.fn()
  const responder: Responder = () => {
    const resposta = new Response(null, { status: 200, headers: { 'Content-Type': 'application/pdf' } })
    resposta.arrayBuffer = () => {
      lido()
      return new Promise<ArrayBuffer>((ok) => (entregar = () => ok(BYTES.slice().buffer)))
    }
    return resposta
  }
  return { responder, lido, soltar: () => entregar() }
}

async function abrirNaRota(api: Api, rota: string) {
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(rota as never))
}

function cobranca(extras: Record<string, Responder>, dados: Parameters<typeof detalheDaCobranca>[0]) {
  return apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      [`GET /api/v1/financeiro/cobrancas/${ID}/`]: () =>
        json(200, detalheDaCobranca({ id: ID, situacao: 'PAGA', acoes: [], ...dados })),
      [`GET /api/v1/financeiro/cobrancas/${ID}/historico/`]: () => json(200, []),
      ...extras,
    }),
  )
}

const pagamentoComComprovante = {
  id: PAGAMENTO,
  forma: 'COMPROVANTE',
  data_pagamento: '2026-12-05',
  recebedor: null,
  comprovante_disponivel: true,
  comprovante_nome: 'comp.pdf',
  situacao: 'VALIDADO',
  decidido_por: PESSOA_BRUNO,
  motivo_texto: '',
  decisao_texto: '',
  registrado_em: '2026-12-05T10:00:00Z',
  decidido_em: '2026-12-05T12:00:00Z',
} as const

interface Ponto {
  nome: string
  /** Abre a tela e devolve a API e o botão que baixa o arquivo. */
  abrir: (download: Responder) => Promise<{ api: Api; botao: string }>
}

const PONTOS: Ponto[] = [
  {
    nome: 'recibo da cobrança',
    abrir: async (download) => {
      const api = cobranca({ [`GET /api/v1/financeiro/cobrancas/${ID}/recibo/`]: download }, {})
      await abrirNaRota(api, `/cobranca/${ID}`)
      return { api, botao: 'Baixar recibo (PDF)' }
    },
  },
  {
    nome: 'comprovante de pagamento da cobrança',
    abrir: async (download) => {
      const rota = `GET /api/v1/financeiro/cobrancas/${ID}/pagamentos/${PAGAMENTO}/comprovante/`
      const api = cobranca({ [rota]: download }, { pagamentos: [pagamentoComComprovante] })
      await abrirNaRota(api, `/cobranca/${ID}`)
      return { api, botao: 'Abrir comprovante' }
    },
  },
  {
    nome: 'comprovante da entrada',
    abrir: async (download) => {
      const entrada = entradaFalsa({ id: ID, comprovante_disponivel: true, comprovante_nome: 'pix.pdf' })
      const rota = `GET /api/v1/financeiro/entradas/${ID}/comprovante/`
      const api = apiFinanceiroFalsa(
        rotasBaseFinanceiro({ ...rotasDoDetalheDaEntrada(entrada), [rota]: download }),
      )
      await abrirNaRota(api, `/entrada/${ID}`)
      return { api, botao: 'Abrir comprovante (pix.pdf)' }
    },
  },
  {
    nome: 'comprovante da saída',
    abrir: async (download) => {
      const envio = envioFalso()
      const rota = `GET /api/v1/financeiro/saidas/${SAIDA_ID}/envios/${envio.id}/comprovante/`
      const saida = detalheDaSaidaFalso({ envios: [envio] })
      const api = apiFinanceiroFalsa(
        rotasBaseFinanceiro({ ...rotasDoDetalheDaSaida(saida), [rota]: download }),
      )
      await abrirNaRota(api, `/saida/${SAIDA_ID}`)
      return { api, botao: 'Abrir comprovante do envio (ted.pdf)' }
    },
  },
  {
    nome: 'cotação do pedido de gasto',
    abrir: async (download) => {
      const gasto = versao({ conteudo: CONTEUDO_DO_GASTO, valor: '150.00', resumo: 'Bolas de treino' })
      const api = apiDoDetalhe({ versoes: [gasto] }, { [COTACAO]: download })
      await abrirDetalhe(api)
      return { api, botao: 'Abrir cotação (cotacao.pdf)' }
    },
  },
  {
    nome: 'versão do documento',
    abrir: async (download) => {
      const api = apiDeDocumentos(['ver_documentos'], {
        [DETALHE_DO_DOCUMENTO]: () => json(200, detalheDoDocumento()),
        [ARQUIVO_VIGENTE]: download,
      })
      await abrirNaRota(api, `/documento/${ID_DO_DOCUMENTO}`)
      return { api, botao: 'Abrir a versão vigente' }
    },
  },
]

let ouvintesDoEstado: ((estado: AppStateStatus) => void)[] = []

const confirmarNoAlerta: typeof Alert.alert = (_titulo, _mensagem, botoes) =>
  void botoes?.find((botao) => botao.style === 'destructive')?.onPress?.()

async function sairDaConta(api: Api) {
  api.rotas[SAIR_DO_APP] = semConteudo
  await act(async () => router.navigate('/mais' as never))
  await fireEvent.press(await screen.findByTestId('mais-sair'))
}

async function receber401(api: Api) {
  api.rotas[SESSAO] = erroDaApi(401, 'NOT_AUTHENTICATED')
  await act(async () => ouvintesDoEstado.forEach((ouvinte) => ouvinte('active')))
}

const FINS = [
  { fim: 'saída', encerrar: sairDaConta },
  { fim: '401', encerrar: receber401 },
]

const anexosNoCache = () =>
  [...arquivosEnvioEstado.gravados.keys()].filter((caminho) => caminho.startsWith('file:///cache/anexos/'))

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
  ouvintesDoEstado = []
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_tipo, ouvinte) => {
    ouvintesDoEstado.push(ouvinte as (estado: AppStateStatus) => void)
    return { remove: () => undefined } as ReturnType<typeof AppState.addEventListener>
  })
  jest.spyOn(Alert, 'alert').mockImplementation(confirmarNoAlerta)
})

afterEach(() => {
  jest.restoreAllMocks()
})

describe.each(PONTOS)('$nome', ({ abrir }) => {
  it.each(FINS)('não grava nem abre o que chega depois da $fim', async ({ encerrar }) => {
    const download = downloadPreso()
    const { api, botao } = await abrir(download.responder)
    await fireEvent.press(await screen.findByRole('button', { name: botao }))
    await waitFor(() => expect(download.lido).toHaveBeenCalled())

    await encerrar(api)
    await screen.findByLabelText('Nome de usuário ou e-mail')
    await act(async () => {
      download.soltar()
      await jest.advanceTimersByTimeAsync(20)
    })

    expect(anexosNoCache()).toEqual([])
    expect(arquivosEnvioEstado.visualizados).toEqual([])
  })
})
