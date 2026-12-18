import { fireEvent, screen, waitFor, within } from '@testing-library/react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  ACOES_DE_COMUNICACAO,
  apiDeDocumentos,
  ARQUIVAR,
  DESARQUIVAR,
  DETALHE_DO_DOCUMENTO,
  detalheDoDocumento,
  documentoDaLista,
  ID_DO_DOCUMENTO,
  LISTA_DE_DOCUMENTOS,
  paginaDeDocumentos,
} from '@/test/documentosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

function documentoVigente() {
  return detalheDoDocumento({ situacao: 'VIGENTE', acoes: ['nova_versao', 'arquivar'] })
}

function documentoArquivado() {
  return detalheDoDocumento({ situacao: 'ARQUIVADO', acoes: ['desarquivar'] })
}

async function abrirDetalhe(inicial = documentoVigente(), extras: Record<string, Responder> = {}) {
  const falsa = apiDeDocumentos(['ver_documentos'], {
    [LISTA_DE_DOCUMENTOS]: paginaDeDocumentos([documentoDaLista()]),
    [DETALHE_DO_DOCUMENTO]: () => json(200, inicial),
    [ARQUIVAR]: () => json(200, documentoArquivado()),
    [DESARQUIVAR]: () => json(200, documentoVigente()),
    ...extras,
  })
  await abrirApp(falsa)
  await fireEvent.press(await screen.findByRole('button', { name: 'Documentos' }))
  await fireEvent.press(await screen.findByTestId(`documento-${ID_DO_DOCUMENTO}`))
  await screen.findByTestId('detalhe-do-documento')
  return falsa
}

describe('arquivar e desarquivar documento (RF-140, RN-014)', () => {
  it('arquiva e desarquiva na hora e troca o detalhe pelo devolvido', async () => {
    const falsa = await abrirDetalhe()

    await fireEvent.press(screen.getByTestId('documento-acao-arquivar'))

    expect(await screen.findByTestId('documento-aviso-acao')).toHaveTextContent(
      'Pronto: o documento foi atualizado.',
    )
    const tela = within(screen.getByTestId('detalhe-do-documento'))
    const cabecalho = within(tela.getByTestId('documento-cabecalho'))
    expect(cabecalho.getByText('Arquivado')).toBeOnTheScreen()
    expect(tela.getByRole('button', { name: 'Desarquivar' })).toBeOnTheScreen()
    expect(tela.queryByRole('button', { name: 'Arquivar' })).toBeNull()
    expect(falsa.pedidos.filter((p) => p.rota === ARQUIVAR)).toHaveLength(1)

    await fireEvent.press(screen.getByTestId('documento-acao-desarquivar'))

    await waitFor(() => expect(falsa.pedidos.filter((p) => p.rota === DESARQUIVAR)).toHaveLength(1))
    expect(await screen.findByTestId('documento-aviso-acao')).toHaveTextContent(
      'Pronto: o documento foi atualizado.',
    )
    expect(cabecalho.getByText('Vigente')).toBeOnTheScreen()
    expect(tela.getByRole('button', { name: 'Arquivar' })).toBeOnTheScreen()
  })

  it('consulta a lista de novo', async () => {
    const falsa = await abrirDetalhe()
    const listas = () => falsa.pedidos.filter((p) => p.rota === LISTA_DE_DOCUMENTOS).length
    const antes = listas()

    await fireEvent.press(screen.getByTestId('documento-acao-arquivar'))

    await screen.findByTestId('documento-aviso-acao')
    await waitFor(() => expect(listas()).toBeGreaterThan(antes))
  })

  it('o 422 mostra o texto e consulta o detalhe', async () => {
    const falsaArquivar = await abrirDetalhe(documentoVigente(), {
      [ARQUIVAR]: erroDaApi(422, 'DOCUMENTO_JA_ARQUIVADO'),
    })
    const detalhesArquivar = () =>
      falsaArquivar.pedidos.filter((p) => p.rota === DETALHE_DO_DOCUMENTO).length
    const antesArquivar = detalhesArquivar()

    await fireEvent.press(screen.getByTestId('documento-acao-arquivar'))

    expect(await screen.findByText('O documento já está arquivado.')).toBeOnTheScreen()
    await waitFor(() => expect(detalhesArquivar()).toBeGreaterThan(antesArquivar))
  })

  it('o 422 ao desarquivar mostra o texto do código e consulta o detalhe', async () => {
    const falsa = await abrirDetalhe(documentoArquivado(), {
      [DESARQUIVAR]: erroDaApi(422, 'DOCUMENTO_NAO_ESTA_ARQUIVADO'),
    })
    const detalhes = () => falsa.pedidos.filter((p) => p.rota === DETALHE_DO_DOCUMENTO).length
    const antes = detalhes()

    await fireEvent.press(screen.getByTestId('documento-acao-desarquivar'))

    expect(await screen.findByText('O documento não está arquivado.')).toBeOnTheScreen()
    await waitFor(() => expect(detalhes()).toBeGreaterThan(antes))
  })

  it('o 403 reconsulta as ações gerais', async () => {
    const falsa = await abrirDetalhe(documentoVigente(), {
      [ARQUIVAR]: erroDaApi(403, 'PERMISSION_DENIED'),
    })
    const consultas = () => falsa.pedidos.filter((p) => p.rota === ACOES_DE_COMUNICACAO).length
    const antes = consultas()

    await fireEvent.press(screen.getByTestId('documento-acao-arquivar'))

    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(consultas()).toBeGreaterThan(antes))
  })
})
