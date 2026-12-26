// A ação aberta num detalhe: "Fechar" e trocar de ação não apagam em silêncio o que foi preenchido, o
// formulário de uma ação que deixou de valer sai com aviso, e o resultado aparece onde a pessoa está.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { type Href, router } from 'expo-router'
import { AccessibilityInfo, ScrollView } from 'react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { apiDoDetalhe, detalhe as solicitacao, DETALHE, ID_DA_SOLICITACAO } from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { arquivosEnvioEstado, imagePickerEstado, limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import {
  apiDoFeed,
  COMENTARIOS_DO_COMUNICADO,
  DESPUBLICAR,
  DETALHE_DO_COMUNICADO,
  detalheDoComunicado,
  ID_DO_COMUNICADO,
  paginaDeComentarios,
} from '@/test/comunicadosFalsos'
import {
  apiDeDocumentos,
  DETALHE_DO_DOCUMENTO,
  detalheDoDocumento,
  ID_DO_DOCUMENTO,
} from '@/test/documentosFalsos'
import { entradaFalsa, rotasDoDetalheDaEntrada } from '@/test/entradasERecorrenciasFalso'
import {
  apiDeEventos,
  DETALHE_DO_EVENTO,
  detalheDoEvento,
  ID_DO_EVENTO,
  rotasDoDetalheDoEvento,
} from '@/test/eventosFalsos'
import { apiFinanceiroFalsa, detalheDaCobranca, rotasBaseFinanceiro } from '@/test/financeiroFalso'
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

const F = '/api/v1/financeiro'
const COBRANCA = detalheDaCobranca()
const ENTRADA = entradaFalsa()
const MOTIVOS = () => json(200, [])
const DO_ITEM = 'Este item mudou depois que você o abriu, e esta ação não vale mais. Veja a situação atual.'
const DO_PEDIDO =
  'Este pedido mudou depois que você o abriu, e esta ação não vale mais. Veja a situação atual.'

interface Tela {
  nome: string
  destino: string
  rolagem: string
  api: (acoes: string[]) => ReturnType<typeof apiFinanceiroFalsa>
  rota: string
  resposta: (acoes: string[]) => Response
  /** A primeira ação, a segunda e os botões delas. */
  acoes: [string, string]
  botoes: [string, string]
  campo: string
  confirmar: string | RegExp
  naoVale: string
}

const TELAS: Tela[] = [
  {
    nome: 'cobrança',
    destino: `/cobranca/${COBRANCA.id}`,
    rolagem: 'detalhe-da-cobranca',
    api: (acoes) =>
      apiFinanceiroFalsa(
        rotasBaseFinanceiro({
          [`GET ${F}/cobrancas/${COBRANCA.id}/`]: () => json(200, detalheDaCobranca({ acoes })),
          [`GET ${F}/cobrancas/${COBRANCA.id}/historico/`]: () => json(200, []),
        }),
      ),
    rota: `GET ${F}/cobrancas/${COBRANCA.id}/`,
    resposta: (acoes) => json(200, detalheDaCobranca({ acoes })),
    acoes: ['questionar', 'justificar_divida'],
    botoes: ['acao-cobranca-questionar', 'acao-cobranca-justificar_divida'],
    campo: 'Justificativa',
    confirmar: 'acao-confirmar-questionar',
    naoVale: DO_ITEM,
  },
  {
    nome: 'entrada',
    destino: `/entrada/${ENTRADA.id}`,
    rolagem: 'detalhe-da-entrada',
    api: (acoes) =>
      apiFinanceiroFalsa(
        rotasBaseFinanceiro({
          ...rotasDoDetalheDaEntrada(entradaFalsa({ acoes })),
          'GET /api/v1/aprovacoes/motivos/': MOTIVOS,
        }),
      ),
    rota: `GET ${F}/entradas/${ENTRADA.id}/`,
    resposta: (acoes) => json(200, entradaFalsa({ acoes })),
    acoes: ['validar', 'rejeitar'],
    botoes: ['acao-entrada-validar', 'acao-entrada-rejeitar'],
    campo: 'Texto (opcional)',
    confirmar: 'entrada-confirmar-validar',
    naoVale: DO_ITEM,
  },
  {
    nome: 'saída',
    destino: `/saida/${SAIDA_ID}`,
    rolagem: 'detalhe-da-saida',
    api: (acoes) =>
      apiFinanceiroFalsa(rotasBaseFinanceiro(rotasDoDetalheDaSaida(detalheDaSaidaFalso({ acoes })))),
    rota: `GET ${F}/saidas/${SAIDA_ID}/`,
    resposta: (acoes) => json(200, detalheDaSaidaFalso({ acoes })),
    acoes: ['prestar_contas', 'enviar_recurso'],
    botoes: ['saida-acao-prestar_contas', 'saida-acao-enviar_recurso'],
    campo: 'Total gasto (R$)',
    confirmar: 'saida-confirmar-prestar_contas',
    naoVale: DO_ITEM,
  },
  {
    nome: 'solicitação',
    destino: `/solicitacao/${ID_DA_SOLICITACAO}`,
    rolagem: 'detalhe-da-solicitacao',
    api: (acoes) => apiFinanceiroFalsa(apiDoDetalhe({ acoes }).rotas),
    rota: DETALHE,
    resposta: (acoes) => json(200, solicitacao({ acoes })),
    acoes: ['cancelar', 'reabrir'],
    botoes: ['acao-cancelar', 'acao-reabrir'],
    campo: 'Motivo do cancelamento',
    confirmar: 'acao-confirmar',
    naoVale: DO_PEDIDO,
  },
  {
    nome: 'evento',
    destino: `/evento/${ID_DO_EVENTO}`,
    rolagem: 'detalhe-do-evento',
    api: (acoes) => apiDeEventos(['ver_eventos'], rotasDoDetalheDoEvento(detalheDoEvento({ acoes }))),
    rota: DETALHE_DO_EVENTO,
    resposta: (acoes) => json(200, detalheDoEvento({ acoes })),
    acoes: ['reabrir', 'cancelar'],
    botoes: ['evento-acao-reabrir', 'evento-acao-cancelar'],
    campo: 'Justificativa',
    confirmar: 'evento-confirmar-reabrir',
    naoVale: DO_ITEM,
  },
  {
    nome: 'comunicado',
    destino: `/comunicado/${ID_DO_COMUNICADO}`,
    rolagem: 'detalhe-do-comunicado',
    api: (acoes) =>
      apiDoFeed(['ver_feed'], {
        [DETALHE_DO_COMUNICADO]: () => json(200, detalheDoComunicado({ acoes })),
        [COMENTARIOS_DO_COMUNICADO]: paginaDeComentarios(),
      }),
    rota: DETALHE_DO_COMUNICADO,
    resposta: (acoes) => json(200, detalheDoComunicado({ acoes })),
    acoes: ['despublicar', 'fixar'],
    botoes: ['comunicado-acao-despublicar', 'comunicado-acao-fixar'],
    campo: 'Motivo',
    confirmar: 'comunicado-confirmar-despublicar',
    naoVale: DO_ITEM,
  },
  {
    nome: 'documento',
    destino: `/documento/${ID_DO_DOCUMENTO}`,
    rolagem: 'detalhe-do-documento',
    api: (acoes) =>
      apiDeDocumentos(['ver_documentos'], {
        [DETALHE_DO_DOCUMENTO]: () => json(200, detalheDoDocumento({ acoes })),
      }),
    rota: DETALHE_DO_DOCUMENTO,
    resposta: (acoes) => json(200, detalheDoDocumento({ acoes })),
    acoes: ['nova_versao', 'arquivar'],
    botoes: ['documento-acao-nova_versao', 'documento-acao-arquivar'],
    campo: 'Motivo',
    confirmar: 'documento-confirmar-nova_versao',
    naoVale: DO_ITEM,
  },
]

let anunciar: jest.SpyInstance
let rolar: jest.SpyInstance

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
  anunciar = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockClear()
  rolar = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => undefined)
})

afterEach(() => {
  jest.restoreAllMocks()
})

const ditas = (texto: string) => anunciar.mock.calls.filter(([dito]) => dito === texto).length
const pergunta = () => screen.queryByText('Descartar o que você preencheu?')
const tocar = (nome: string) => fireEvent.press(screen.getByRole('button', { name: nome }))
const digitar = async (rotulo: string, texto: string) =>
  fireEvent.changeText(await screen.findByLabelText(rotulo), texto)

async function abrir(tela: Tela, extras: Record<string, Responder> = {}) {
  const falsa = tela.api(tela.acoes)
  Object.assign(falsa.rotas, extras)
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(tela.destino as Href))
  await fireEvent.press(await screen.findByTestId(tela.botoes[0]))
  await screen.findByLabelText(tela.campo)
  return falsa
}

const atualizar = async (tela: Tela) =>
  act(async () => screen.getByTestId(tela.rolagem).props.refreshControl.props.onRefresh())

describe.each(TELAS)('$nome', (tela) => {
  it('"Fechar" com algo digitado pergunta; continuar mantém, descartar fecha', async () => {
    await abrir(tela)
    await digitar(tela.campo, '150')

    await tocar('Fechar')
    expect(pergunta()).toBeOnTheScreen()
    await tocar('Continuar preenchendo')
    expect(pergunta()).toBeNull()
    expect(screen.getByLabelText(tela.campo)).toHaveDisplayValue('150')

    await tocar('Fechar')
    await tocar('Descartar')
    expect(screen.queryByLabelText(tela.campo)).toBeNull()
    expect(pergunta()).toBeNull()
  })

  it('vazio, fecha sem perguntar; tocar na ação já aberta não apaga nada', async () => {
    await abrir(tela)
    await digitar(tela.campo, '150')
    await fireEvent.press(screen.getByTestId(tela.botoes[0]))
    expect(pergunta()).toBeNull()
    expect(screen.getByLabelText(tela.campo)).toHaveDisplayValue('150')

    await digitar(tela.campo, '')
    await tocar('Fechar')
    expect(pergunta()).toBeNull()
    expect(screen.queryByLabelText(tela.campo)).toBeNull()
  })

  it('trocar de ação com algo digitado pergunta antes', async () => {
    const falsa = await abrir(tela)
    await digitar(tela.campo, '150')
    const escritas = () => falsa.pedidos.filter(({ rota }) => rota.startsWith('POST')).length
    const antes = escritas()

    await fireEvent.press(screen.getByTestId(tela.botoes[1]))
    expect(pergunta()).toBeOnTheScreen()
    await tocar('Continuar preenchendo')
    expect(screen.getByLabelText(tela.campo)).toHaveDisplayValue('150')
    expect(escritas()).toBe(antes)
  })

  it('a ação que deixa de valer tira o formulário, com o motivo à vista e dito uma vez', async () => {
    const falsa = await abrir(tela)
    await digitar(tela.campo, '150')
    falsa.rotas[tela.rota] = () => tela.resposta([tela.acoes[1]])

    await atualizar(tela)

    expect(await screen.findByText(tela.naoVale)).toBeOnTheScreen()
    expect(screen.queryByLabelText(tela.campo)).toBeNull()
    expect(screen.queryByTestId(tela.confirmar)).toBeNull()
    expect(ditas(tela.naoVale)).toBe(1)
    expect(screen.getByTestId(tela.botoes[1])).toBeOnTheScreen()
  })

  it('a atualização que falha avisa, mantém o item e deixa tentar de novo', async () => {
    const falsa = await abrir(tela)
    falsa.rotas[tela.rota] = erroDaApi(500, 'CODIGO_SEM_TEXTO', 'Falha ao atualizar.')

    await atualizar(tela)
    expect(await screen.findByText('Falha ao atualizar.')).toBeOnTheScreen()
    expect(screen.getByLabelText(tela.campo)).toBeOnTheScreen()

    falsa.rotas[tela.rota] = () => tela.resposta(tela.acoes)
    await tocar('Tentar de novo')
    await waitFor(() => expect(screen.queryByText('Falha ao atualizar.')).toBeNull())
  })
})

it('trocar de ação com a foto escolhida pergunta; só o descarte apaga a cópia', async () => {
  imagePickerEstado.resultadoCamera = {
    canceled: false,
    assets: [{ uri: 'file:///tmp/nota.jpg', width: 1200, height: 900, fileName: 'nota.jpg' }],
  }
  const envios = () =>
    [...arquivosEnvioEstado.gravados.keys()].filter((uri) => uri.startsWith('file:///cache/envios/'))
  await abrir(TELAS[2] as Tela)
  await tocar('Tirar foto')
  await screen.findByText('Comprovante escolhido: nota.jpg')

  await fireEvent.press(screen.getByTestId('saida-acao-enviar_recurso'))
  expect(pergunta()).toBeOnTheScreen()
  expect(envios()).toHaveLength(1)
  await tocar('Descartar')

  expect(await screen.findByLabelText('Valor enviado (R$)')).toBeOnTheScreen()
  await waitFor(() => expect(envios()).toEqual([]))
})

describe('o resultado da ação', () => {
  const PRONTO = 'Pronto: a cobrança foi atualizada.'
  const QUESTIONAR = `POST ${F}/cobrancas/${COBRANCA.id}/questionar/`

  it('sobe até a confirmação e a diz, também na segunda vez', async () => {
    await abrir(TELAS[0] as Tela, { [QUESTIONAR]: () => json(200, COBRANCA) })
    const enviar = async () => {
      await digitar('Justificativa', 'Já paguei')
      rolar.mockClear()
      await tocar('Confirmar')
      expect(await screen.findByText(PRONTO)).toBeOnTheScreen()
      expect(rolar).toHaveBeenCalledWith({ y: 0, animated: true })
    }
    await enviar()
    expect(ditas(PRONTO)).toBe(1)
    // O sucesso é da própria pessoa: não é uma ação que deixou de valer.
    expect(ditas(DO_ITEM)).toBe(0)

    await fireEvent.press(screen.getByTestId('acao-cobranca-questionar'))
    expect(screen.queryByText(PRONTO)).toBeNull()
    await enviar()
    expect(ditas(PRONTO)).toBe(2)
  })

  it('recusada, não diz que deu certo', async () => {
    await abrir(TELAS[5] as Tela, { [DESPUBLICAR]: erroDaApi(422, 'REGRA', 'Não pode agora.') })
    await digitar('Motivo', 'Erro')
    await tocar('Confirmar')

    expect(await screen.findByText('Não pode agora.')).toBeOnTheScreen()
    expect(screen.queryByTestId('comunicado-aviso')).toBeNull()
  })
})
