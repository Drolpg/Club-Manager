import { fireEvent, screen, waitFor, within } from '@testing-library/react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  arquivosEnvioEstado,
  documentPickerEstado,
  imagePickerEstado,
  limparComprovantesFalsos,
} from '@/test/comprovantesFalsos'
import {
  ACOES_DE_COMUNICACAO,
  apiDeDocumentos,
  DETALHE_DO_DOCUMENTO,
  detalheDoDocumento,
  documentoDaLista,
  ID_DO_DOCUMENTO,
  LISTA_DE_DOCUMENTOS,
  NOVA_VERSAO,
  paginaDeDocumentos,
  versaoDoDocumento,
} from '@/test/documentosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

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

const FOTO = { uri: 'file:///tmp/estatuto-v3.jpg', width: 1200, height: 900, fileName: 'estatuto-v3.jpg' }
const PDF = { uri: 'file:///tmp/estatuto-v3.pdf', name: 'estatuto-v3.pdf', mimeType: 'application/pdf' }

function documentoInicial() {
  return detalheDoDocumento({ acoes: ['nova_versao', 'arquivar'] })
}

function documentoComVersao3() {
  return detalheDoDocumento({
    versao_atual: 3,
    acoes: ['nova_versao', 'arquivar'],
    versoes: [
      versaoDoDocumento(),
      versaoDoDocumento({
        numero: 2,
        motivo: 'Correção do artigo 5',
        enviada_em: '2026-12-05T09:30:00-03:00',
        situacao: 'SUBSTITUIDA',
        nome: 'estatuto.pdf',
        tamanho: 870400,
      }),
      versaoDoDocumento({
        numero: 3,
        motivo: 'Ajuste no artigo 10',
        enviada_em: '2026-12-15T14:00:00-03:00',
        situacao: 'VIGENTE',
        nome: 'estatuto-v3.jpg',
        mime: 'image/jpeg',
        tamanho: 614400,
      }),
    ],
  })
}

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

async function abrirDetalhe(extras: Record<string, () => Response | Promise<Response>> = {}) {
  const falsa = apiDeDocumentos(['ver_documentos'], {
    [LISTA_DE_DOCUMENTOS]: paginaDeDocumentos([documentoDaLista()]),
    [DETALHE_DO_DOCUMENTO]: () => json(200, documentoInicial()),
    [NOVA_VERSAO]: () => json(201, documentoComVersao3()),
    ...extras,
  })
  await abrirApp(falsa)
  await fireEvent.press(await screen.findByRole('button', { name: 'Documentos' }))
  await fireEvent.press(await screen.findByTestId(`documento-${ID_DO_DOCUMENTO}`))
  await screen.findByTestId('detalhe-do-documento')
  return falsa
}

function enviado(falsa: Awaited<ReturnType<typeof abrirDetalhe>>) {
  return falsa.pedidos.find((p) => p.rota === NOVA_VERSAO)
}

describe('nova versão do documento (RF-139, RF-170, RN-013)', () => {
  it('abre dentro do detalhe e envia motivo e arquivo', async () => {
    imagePickerEstado.resultadoCamera = { canceled: false, assets: [FOTO] }
    const falsa = await abrirDetalhe()

    await fireEvent.press(screen.getByTestId('documento-acao-nova_versao'))
    await screen.findByTestId('documento-confirmar-nova_versao')
    await fireEvent.changeText(screen.getByTestId('documento-campo-motivo'), 'Ajuste no artigo 10')
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    expect(await screen.findByText('Arquivo escolhido: estatuto-v3.jpg')).toBeOnTheScreen()
    expect(enviosNoCache()).toHaveLength(1)
    await fireEvent.press(screen.getByTestId('documento-confirmar-nova_versao'))

    await screen.findByText('Pronto: o documento foi atualizado.')
    const campos = enviado(falsa)?.camposMultipart
    expect(campos).toMatchObject({ motivo: 'Ajuste no artigo 10' })
    const parte = campos?.arquivo as { name: string; type: string }
    expect(parte.name).toBe('estatuto-v3.jpg')
    expect(parte.type).toBe('image/jpeg')
  })

  it('envia por galeria ou arquivo PDF e fecha o formulário apagando a cópia', async () => {
    imagePickerEstado.resultadoGaleria = { canceled: false, assets: [FOTO] }
    const falsa = await abrirDetalhe()

    await fireEvent.press(screen.getByTestId('documento-acao-nova_versao'))
    await screen.findByTestId('documento-confirmar-nova_versao')
    await fireEvent.press(screen.getByRole('button', { name: 'Escolher da galeria' }))
    await screen.findByText('Arquivo escolhido: estatuto-v3.jpg')
    expect(enviosNoCache()).toHaveLength(1)
    await fireEvent.press(screen.getByTestId('documento-fechar-nova_versao'))
    await fireEvent.press(await screen.findByTestId('descarte-confirmar'))
    expect(screen.queryByTestId('documento-confirmar-nova_versao')).toBeNull()
    await waitFor(() => expect(enviosNoCache()).toEqual([]))

    documentPickerEstado.resultado = { canceled: false, assets: [PDF] }
    await fireEvent.press(screen.getByTestId('documento-acao-nova_versao'))
    await screen.findByTestId('documento-confirmar-nova_versao')
    await fireEvent.changeText(screen.getByTestId('documento-campo-motivo'), 'Versão consolidada')
    await fireEvent.press(screen.getByRole('button', { name: 'Escolher arquivo' }))
    expect(await screen.findByText('Arquivo escolhido: estatuto-v3.pdf')).toBeOnTheScreen()
    await fireEvent.press(screen.getByTestId('documento-confirmar-nova_versao'))

    await screen.findByText('Pronto: o documento foi atualizado.')
    const parte = enviado(falsa)?.camposMultipart?.arquivo as { name: string; type: string }
    expect(parte.name).toBe('estatuto-v3.pdf')
    expect(parte.type).toBe('application/pdf')
  })

  it('sem motivo mostra o erro no campo', async () => {
    const detalhes = {
      motivo: ['Informe o motivo da nova versão.'],
      arquivo: ['Envie um arquivo de documento válido.'],
    }
    const falsa = await abrirDetalhe({
      [NOVA_VERSAO]: erroDaApi(400, 'VALIDATION_ERROR', 'Entrada inválida.', detalhes),
    })

    await fireEvent.press(screen.getByTestId('documento-acao-nova_versao'))
    await screen.findByTestId('documento-confirmar-nova_versao')
    await fireEvent.press(screen.getByTestId('documento-confirmar-nova_versao'))

    expect(await screen.findByText('Informe o motivo da nova versão.')).toBeOnTheScreen()
    const doArquivo = within(screen.getByTestId('documento-versao-comprovante'))
    expect(doArquivo.getByText('Envie um arquivo de documento válido.')).toBeOnTheScreen()
    expect(enviado(falsa)).toBeDefined()
    expect(enviado(falsa)?.camposMultipart).toBeNull()
  })

  it('com sucesso mostra o texto e a nova versão vigente', async () => {
    imagePickerEstado.resultadoCamera = { canceled: false, assets: [FOTO] }
    const falsa = await abrirDetalhe()
    const listas = () => falsa.pedidos.filter((p) => p.rota === LISTA_DE_DOCUMENTOS).length
    const antes = listas()

    await fireEvent.press(screen.getByTestId('documento-acao-nova_versao'))
    await screen.findByTestId('documento-confirmar-nova_versao')
    await fireEvent.changeText(screen.getByTestId('documento-campo-motivo'), 'Ajuste no artigo 10')
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    await screen.findByText('Arquivo escolhido: estatuto-v3.jpg')
    await fireEvent.press(screen.getByTestId('documento-confirmar-nova_versao'))

    expect(await screen.findByTestId('documento-aviso-acao')).toHaveTextContent(
      'Pronto: o documento foi atualizado.',
    )
    expect(screen.queryByTestId('documento-confirmar-nova_versao')).toBeNull()
    expect(enviosNoCache()).toEqual([])
    const tela = within(screen.getByTestId('detalhe-do-documento'))
    expect(tela.getByText('Versão 3 · Vigente')).toBeOnTheScreen()
    expect(tela.getByText('Motivo: Ajuste no artigo 10')).toBeOnTheScreen()
    expect(tela.getByText('Versão 2 · Substituída')).toBeOnTheScreen()
    expect(tela.getByText('Versão 1 · Substituída')).toBeOnTheScreen()
    await waitFor(() => expect(listas()).toBeGreaterThan(antes))
  })

  it('documento arquivado mostra o texto e consulta o detalhe', async () => {
    const falsa = await abrirDetalhe({
      [NOVA_VERSAO]: erroDaApi(422, 'DOCUMENTO_ARQUIVADO'),
    })
    const detalhes = () => falsa.pedidos.filter((p) => p.rota === DETALHE_DO_DOCUMENTO).length
    const antes = detalhes()

    await fireEvent.press(screen.getByTestId('documento-acao-nova_versao'))
    await screen.findByTestId('documento-confirmar-nova_versao')
    await fireEvent.changeText(screen.getByTestId('documento-campo-motivo'), 'Ajuste tardio')
    await fireEvent.press(screen.getByTestId('documento-confirmar-nova_versao'))

    expect(await screen.findByText('O documento está arquivado.')).toBeOnTheScreen()
    await waitFor(() => expect(detalhes()).toBeGreaterThan(antes))
  })

  it('um 403 mostra o texto e reconsulta as ações gerais', async () => {
    const falsa = await abrirDetalhe({
      [NOVA_VERSAO]: erroDaApi(403, 'PERMISSION_DENIED'),
    })
    const consultas = () => falsa.pedidos.filter((p) => p.rota === ACOES_DE_COMUNICACAO).length
    const antes = consultas()

    await fireEvent.press(screen.getByTestId('documento-acao-nova_versao'))
    await screen.findByTestId('documento-confirmar-nova_versao')
    await fireEvent.press(screen.getByTestId('documento-confirmar-nova_versao'))

    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(consultas()).toBeGreaterThan(antes))
  })

  it('a foto recuperada abre o formulário com ela como arquivo', async () => {
    imagePickerEstado.resultadoPendente = { canceled: false, assets: [FOTO] }

    await abrirDetalhe()

    expect(await screen.findByTestId('documento-confirmar-nova_versao')).toBeOnTheScreen()
    expect(await screen.findByText('Arquivo escolhido: estatuto-v3.jpg')).toBeOnTheScreen()
  })
})
