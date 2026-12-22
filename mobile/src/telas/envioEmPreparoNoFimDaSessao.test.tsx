// O arquivo que termina de ser preparado depois de a tela sair, ou de a sessão acabar, é apagado e não é
// aplicado (RNF-17, ADR-025).
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

import { json, type apiFalsa } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  arquivosEnvioEstado,
  documentPickerEstado,
  imagePickerEstado,
  limparComprovantesFalsos,
  sistemaDeArquivosComEnviosFalso,
} from '@/test/comprovantesFalsos'
import { rotasDeEntradas } from '@/test/entradasERecorrenciasFalso'
import { FINS_DA_SESSAO, prepararFimDaSessao } from '@/test/fimDaSessao'
import { apiFinanceiroFalsa, detalheDaCobranca, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { abrirMarca, apiDaMarca, ENVIAR_ATIVO } from '@/test/marcaGestaoFalsa'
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

const ID = '0190e000-0000-7000-8000-000000000501'
const FOTO = { uri: 'file:///cache/ImagePicker/foto.jpg', width: 800, height: 600, fileName: 'foto.jpg' }

type Api = ReturnType<typeof apiFalsa>

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
  imagePickerEstado.resultadoCamera = { canceled: false, assets: [FOTO] }
  prepararFimDaSessao()
})

afterEach(() => {
  jest.restoreAllMocks()
})

type Arquivo = InstanceType<typeof sistemaDeArquivosComEnviosFalso.File>

function prenderCopia() {
  const original = sistemaDeArquivosComEnviosFalso.File.prototype.copy
  let soltar: () => void = () => undefined
  const chamada = jest.fn()
  jest
    .spyOn(sistemaDeArquivosComEnviosFalso.File.prototype, 'copy')
    .mockImplementation(async function (this: Arquivo, para) {
      chamada()
      await new Promise<void>((ok) => (soltar = ok))
      await original.call(this, para)
    })
  return {
    emPreparo: () => waitFor(() => expect(chamada).toHaveBeenCalled()),
    soltar: () =>
      act(async () => {
        soltar()
        await jest.advanceTimersByTimeAsync(20)
      }),
  }
}

const copias = () =>
  [...arquivosEnvioEstado.gravados.keys()].filter((caminho) => caminho.startsWith('file:///cache/envios/'))

async function abrirNaRota(api: Api, rota: string) {
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(rota as never))
}

function apiDaCobranca() {
  return apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      [`GET /api/v1/financeiro/cobrancas/${ID}/`]: () => json(200, detalheDaCobranca({ id: ID })),
      [`GET /api/v1/financeiro/cobrancas/${ID}/historico/`]: () => json(200, []),
    }),
  )
}

interface Ponto {
  nome: string
  voltar: string
  /** Abre a tela e toca no botão que escolhe o arquivo. */
  escolher: () => Promise<Api>
}

const tocar = async (nome: string) => fireEvent.press(await screen.findByRole('button', { name: nome }))

const PONTOS: Ponto[] = [
  {
    nome: 'pagamento da cobrança',
    voltar: 'cobranca-voltar',
    escolher: async () => {
      const api = apiDaCobranca()
      await abrirNaRota(api, `/cobranca/${ID}`)
      await tocar('Registrar pagamento')
      await tocar('Tirar foto')
      return api
    },
  },
  {
    nome: 'envio de recurso da saída',
    voltar: 'saida-voltar',
    escolher: async () => {
      const saida = detalheDaSaidaFalso({ acoes: ['enviar_recurso'] })
      const api = apiFinanceiroFalsa(rotasBaseFinanceiro(rotasDoDetalheDaSaida(saida)))
      await abrirNaRota(api, `/saida/${SAIDA_ID}`)
      await tocar('Enviar recurso')
      await tocar('Tirar foto')
      return api
    },
  },
  {
    nome: 'nova entrada',
    voltar: 'nova-entrada-voltar',
    escolher: async () => {
      const api = apiFinanceiroFalsa(
        rotasBaseFinanceiro({
          'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: ['ver_entradas', 'registrar_entrada'] }),
          ...rotasDeEntradas([]),
        }),
      )
      await abrirNaRota(api, '/entrada/nova')
      await tocar('Tirar foto')
      return api
    },
  },
  {
    nome: 'imagem da marca',
    voltar: 'marca-voltar',
    escolher: async () => {
      const uri = 'file:///cache/DocumentPicker/novo.png'
      arquivosEnvioEstado.gravados.set(uri, new Uint8Array([0x89, 0x50]))
      documentPickerEstado.resultado = {
        canceled: false,
        assets: [{ uri, name: 'novo.png', mimeType: 'image/png' }],
      }
      const api = apiDaMarca()
      await abrirMarca(api)
      await tocar('Enviar Escudo')
      return api
    },
  },
]

const enviouImagem = (api: Api) => api.pedidos.some((pedido) => pedido.rota === ENVIAR_ATIVO)

describe.each(PONTOS)('$nome', ({ escolher, voltar }) => {
  it('apaga o que fica pronto depois de a tela sair', async () => {
    const copia = prenderCopia()
    const api = await escolher()
    await copia.emPreparo()

    await fireEvent.press(screen.getByTestId(voltar))
    await copia.soltar()

    expect(copias()).toEqual([])
    expect(enviouImagem(api)).toBe(false)
  })

  it.each(FINS_DA_SESSAO)('apaga o que fica pronto depois da $fim', async ({ encerrar }) => {
    const copia = prenderCopia()
    const api = await escolher()
    await copia.emPreparo()

    await encerrar(api)
    await copia.soltar()

    expect(copias()).toEqual([])
    expect(enviouImagem(api)).toBe(false)
  })
})

describe('foto recuperada na cobrança', () => {
  it('é apagada quando a tela já saiu', async () => {
    imagePickerEstado.resultadoPendente = { canceled: false, assets: [FOTO] }
    const copia = prenderCopia()
    await abrirNaRota(apiDaCobranca(), `/cobranca/${ID}`)
    await copia.emPreparo()

    await fireEvent.press(screen.getByTestId('cobranca-voltar'))
    await copia.soltar()

    expect(copias()).toEqual([])
  })
})
