// Quando os motivos ou as referências do gasto não chegam, o formulário diz o que houve e oferece tentar de
// novo, em vez de ficar com a lista vazia ou em "Carregando..." para sempre (RF-171).
import { act, fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import {
  abrirDetalhe,
  apiDoDetalhe,
  comando,
  CONTEUDO_DO_GASTO,
  MOTIVOS,
  versao,
} from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import { rotasDoDetalheDaEntrada, entradaFalsa } from '@/test/entradasERecorrenciasFalso'
import { apiDeEventos, detalheDoEvento, ID_DO_EVENTO, rotasDoDetalheDoEvento } from '@/test/eventosFalsos'
import {
  apiFinanceiroFalsa,
  detalheDaCobranca,
  itemDeCobranca,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { REFERENCIAS, referenciasDoGasto } from '@/test/formularioDoGastoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { detalheDaSaidaFalso, rotasDoDetalheDaSaida, SAIDA_ID } from '@/test/saidasELancamentosFalso'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@/eventos/relogio', () => ({ hojeDoAparelho: () => new Date(2026, 11, 12, 10, 0) }))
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

const TEXTO_DO_MOTIVO = 'Motivo do teste'
const ID_DA_ENTRADA = '0190f000-0000-7000-8000-000000000201'
const ID_DA_COBRANCA = '0190e000-0000-7000-8000-000000000301'
const FALHA = 'Falhou ao consultar.'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

/** Falha na primeira consulta e responde depois. */
function falhaUmaVez(corpo: () => unknown): Responder {
  let falhou = false
  return () => {
    if (falhou) return json(200, corpo())
    falhou = true
    return erroDaApi(500, 'ERRO_DE_TESTE', FALHA)()
  }
}

const motivos = falhaUmaVez
const umMotivo = () => [{ id: '0190a100-0000-7000-8000-000000000001', texto: TEXTO_DO_MOTIVO }]

async function tentarDeNovo() {
  expect(await screen.findByText(FALHA)).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
}

async function abrirFinanceiro(rotas: Record<string, Responder>, destino: string) {
  await abrirApp(apiFinanceiroFalsa(rotasBaseFinanceiro(rotas)))
  await screen.findByText(/^Olá/)
  await act(async () => router.push(destino as never))
}

describe('falha nos motivos da decisão', () => {
  it('na solicitação: mostra a falha, tenta de novo e traz os motivos', async () => {
    await abrirDetalhe(apiDoDetalhe({ acoes: ['aprovar'] }, { [MOTIVOS]: motivos(umMotivo) }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Aprovar' }))

    await tentarDeNovo()

    expect(await screen.findByText(TEXTO_DO_MOTIVO)).toBeOnTheScreen()
  })

  it('na cobrança: mostra a falha, tenta de novo e traz os motivos', async () => {
    const item = itemDeCobranca({ id: ID_DA_COBRANCA })
    await abrirFinanceiro(
      {
        'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: ['ver_cobrancas'] }),
        [`GET /api/v1/financeiro/cobrancas/${ID_DA_COBRANCA}/`]: () =>
          json(200, detalheDaCobranca({ id: ID_DA_COBRANCA, acoes: ['cancelar'] })),
        [`GET /api/v1/financeiro/cobrancas/${ID_DA_COBRANCA}/historico/`]: () => json(200, []),
        'GET /api/v1/financeiro/cobrancas/': () => json(200, { itens: [item], tem_mais: false }),
        [MOTIVOS]: motivos(umMotivo),
      },
      `/cobranca/${ID_DA_COBRANCA}`,
    )
    await fireEvent.press(await screen.findByTestId('acao-cobranca-cancelar'))

    await tentarDeNovo()

    expect(await screen.findByText(TEXTO_DO_MOTIVO)).toBeOnTheScreen()
  })

  it('na entrada: mostra a falha, tenta de novo e traz os motivos', async () => {
    await abrirFinanceiro(
      {
        ...rotasDoDetalheDaEntrada(entradaFalsa({ id: ID_DA_ENTRADA, acoes: ['validar'] })),
        [MOTIVOS]: motivos(umMotivo),
      },
      `/entrada/${ID_DA_ENTRADA}`,
    )
    await fireEvent.press(await screen.findByTestId('acao-entrada-validar'))

    await tentarDeNovo()

    expect(await screen.findByText(TEXTO_DO_MOTIVO)).toBeOnTheScreen()
  })

  it('na saída: mostra a falha, tenta de novo e traz os motivos', async () => {
    await abrirFinanceiro(
      {
        ...rotasDoDetalheDaSaida(
          detalheDaSaidaFalso({ situacao: 'EM_CONFERENCIA', acoes: ['devolver_prestacao'] }),
        ),
        [MOTIVOS]: motivos(umMotivo),
      },
      `/saida/${SAIDA_ID}`,
    )
    await fireEvent.press(await screen.findByTestId('saida-acao-devolver_prestacao'))

    await tentarDeNovo()

    expect(await screen.findByText(TEXTO_DO_MOTIVO)).toBeOnTheScreen()
  })
})

describe('falha nas referências do gasto', () => {
  const referencias = () => falhaUmaVez(() => referenciasDoGasto())

  it('no complemento: mostra a falha, tenta de novo e abre os itens', async () => {
    await abrirFinanceiro(
      {
        ...rotasDoDetalheDaSaida(
          detalheDaSaidaFalso({ situacao: 'EM_CONFERENCIA', acoes: ['pedir_complemento'] }),
        ),
        [REFERENCIAS]: referencias(),
      },
      `/saida/${SAIDA_ID}`,
    )
    await fireEvent.press(await screen.findByTestId('saida-acao-pedir_complemento'))

    await tentarDeNovo()

    expect(await screen.findByLabelText('Descrição do item 1')).toBeOnTheScreen()
  })

  it('no reenvio do gasto: mostra a falha, tenta de novo e abre os itens', async () => {
    await abrirDetalhe(
      apiDoDetalhe(
        {
          situacao: 'CONTESTADA',
          tipo_nome: 'Solicitação de gasto',
          versoes: [versao({ conteudo: CONTEUDO_DO_GASTO, resumo: 'Bolas de treino' })],
          acoes: ['reenviar'],
        },
        { [REFERENCIAS]: referencias(), [comando('reenviar')]: () => json(200, {}) },
      ),
    )
    await fireEvent.press(await screen.findByRole('button', { name: 'Reenviar' }))

    await tentarDeNovo()

    expect(await screen.findByLabelText('Descrição do item 1')).toBeOnTheScreen()
  })

  it('no orçamento do evento: mostra a falha, tenta de novo e abre os itens', async () => {
    const evento = detalheDoEvento({ envolve_custo: true, acoes: ['vincular_orcamento'] })
    await abrirApp(
      apiDeEventos(['ver_eventos'], {
        ...rotasDoDetalheDoEvento(evento),
        [REFERENCIAS]: referencias(),
      }),
    )
    await screen.findByText(/^Olá/)
    await act(async () => router.push(`/evento/${ID_DO_EVENTO}`))
    await fireEvent.press(await screen.findByTestId('evento-acao-vincular_orcamento'))

    await tentarDeNovo()

    expect(await screen.findByLabelText('Descrição do item 1')).toBeOnTheScreen()
  })
})
