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
  ENVIAR_DOCUMENTO,
  ID_DA_CATEGORIA_INSTITUCIONAL,
  LISTA_DE_DOCUMENTOS,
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

const FOTO = { uri: 'file:///tmp/estatuto.jpg', width: 1200, height: 900, fileName: 'estatuto.jpg' }
const PDF = { uri: 'file:///tmp/regimento.pdf', name: 'regimento.pdf', mimeType: 'application/pdf' }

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

async function abrirFormulario(extras: Record<string, () => Response | Promise<Response>> = {}) {
  const falsa = apiDeDocumentos(['ver_documentos', 'enviar_documento'], {
    [ENVIAR_DOCUMENTO]: () => json(201, detalheDoDocumento()),
    [DETALHE_DO_DOCUMENTO]: () => json(200, detalheDoDocumento()),
    ...extras,
  })
  await abrirApp(falsa)
  await fireEvent.press(await screen.findByRole('button', { name: 'Documentos' }))
  await fireEvent.press(await screen.findByRole('button', { name: 'Enviar documento' }))
  await screen.findByTestId('enviar-documento')
  return falsa
}

async function preencher() {
  await fireEvent.changeText(screen.getByLabelText('Título'), 'Estatuto do clube')
  await fireEvent.changeText(screen.getByLabelText('Descrição (opcional)'), 'Versão para consulta')
  await fireEvent.press(await screen.findByTestId(`documento-categoria-${ID_DA_CATEGORIA_INSTITUCIONAL}`))
}

function enviado(falsa: Awaited<ReturnType<typeof abrirFormulario>>) {
  return falsa.pedidos.find((p) => p.rota === ENVIAR_DOCUMENTO)
}

describe('enviar documento (RF-139, RF-170)', () => {
  it('envia multipart com título, descrição, categoria e a foto da câmera reduzida', async () => {
    imagePickerEstado.resultadoCamera = { canceled: false, assets: [FOTO] }
    const falsa = await abrirFormulario()
    await preencher()

    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    expect(await screen.findByText('Arquivo escolhido: estatuto.jpg')).toBeOnTheScreen()
    expect(enviosNoCache()).toHaveLength(1)
    await fireEvent.press(screen.getByTestId('documento-enviar'))

    expect(await screen.findByTestId('detalhe-do-documento')).toBeOnTheScreen()
    const campos = enviado(falsa)?.camposMultipart
    expect(campos).toMatchObject({
      titulo: 'Estatuto do clube',
      descricao: 'Versão para consulta',
      categoria_id: ID_DA_CATEGORIA_INSTITUCIONAL,
    })
    const parte = campos?.arquivo as { name: string; type: string }
    expect(parte.name).toBe('estatuto.jpg')
    expect(parte.type).toBe('image/jpeg')
    expect(enviosNoCache()).toEqual([])
  })

  it('envia também pela galeria e por arquivo PDF', async () => {
    imagePickerEstado.resultadoGaleria = { canceled: false, assets: [FOTO] }
    const falsa = await abrirFormulario()
    await preencher()
    await fireEvent.press(screen.getByRole('button', { name: 'Escolher da galeria' }))
    await screen.findByText('Arquivo escolhido: estatuto.jpg')
    await fireEvent.press(screen.getByRole('button', { name: 'Trocar' }))
    documentPickerEstado.resultado = { canceled: false, assets: [PDF] }

    await fireEvent.press(screen.getByRole('button', { name: 'Escolher arquivo' }))
    expect(await screen.findByText('Arquivo escolhido: regimento.pdf')).toBeOnTheScreen()
    await fireEvent.press(screen.getByTestId('documento-enviar'))

    await screen.findByTestId('detalhe-do-documento')
    const parte = enviado(falsa)?.camposMultipart?.arquivo as { name: string; type: string }
    expect(parte.name).toBe('regimento.pdf')
    expect(parte.type).toBe('application/pdf')
  })

  it('o aviso de dado pessoal vem antes do arquivo, palavra por palavra', async () => {
    await abrirFormulario()

    expect(
      screen.getByText(
        'Este documento ficará visível a todos os diretores. Não envie dado pessoal desnecessário.',
      ),
    ).toBeOnTheScreen()
    const ordem = screen.getAllByTestId(/^documento-(aviso|arquivo-comprovante)$/).map((e) => e.props.testID)
    expect(ordem).toEqual(['documento-aviso', 'documento-arquivo-comprovante'])
  })

  it('categoria e arquivo não escolhidos ficam fora do corpo, e o erro da API vai ao campo', async () => {
    const detalhes = {
      titulo: ['Informe o título.'],
      categoria_id: ['Escolha uma categoria de documento.'],
      arquivo: ['Envie um arquivo de documento válido.'],
    }
    const falsa = await abrirFormulario({
      [ENVIAR_DOCUMENTO]: erroDaApi(400, 'VALIDATION_ERROR', 'Entrada inválida.', detalhes),
    })

    await fireEvent.press(screen.getByTestId('documento-enviar'))

    expect(await screen.findByText('Informe o título.')).toBeOnTheScreen()
    expect(screen.getByText('Escolha uma categoria de documento.')).toBeOnTheScreen()
    const doArquivo = within(screen.getByTestId('documento-arquivo-comprovante'))
    expect(doArquivo.getByText('Envie um arquivo de documento válido.')).toBeOnTheScreen()
    const campos = enviado(falsa)?.camposMultipart
    expect(campos).toEqual({ descricao: '' })
    expect(screen.queryByTestId('detalhe-do-documento')).toBeNull()
  })

  it('o erro de tipo ou de tamanho do arquivo aparece abaixo de Arquivo', async () => {
    imagePickerEstado.resultadoCamera = { canceled: false, assets: [FOTO] }
    const detalhes = { arquivo: ['O documento excede o limite de 5 MB.'] }
    await abrirFormulario({
      [ENVIAR_DOCUMENTO]: erroDaApi(400, 'VALIDATION_ERROR', 'Entrada inválida.', detalhes),
    })
    await preencher()
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    await screen.findByText('Arquivo escolhido: estatuto.jpg')

    await fireEvent.press(screen.getByTestId('documento-enviar'))

    const doArquivo = within(await screen.findByTestId('documento-arquivo-comprovante'))
    expect(await doArquivo.findByText('O documento excede o limite de 5 MB.')).toBeOnTheScreen()
    expect(enviosNoCache()).toHaveLength(1)
  })

  it('categoria inativa mostra o texto do código no rodapé', async () => {
    await abrirFormulario({ [ENVIAR_DOCUMENTO]: erroDaApi(422, 'CATEGORIA_INATIVA') })
    await preencher()

    await fireEvent.press(screen.getByTestId('documento-enviar'))

    expect(await screen.findByText('Esta categoria está inativa.')).toBeOnTheScreen()
  })

  it('um 403 mostra o texto e reconsulta as ações gerais', async () => {
    const falsa = await abrirFormulario({ [ENVIAR_DOCUMENTO]: erroDaApi(403, 'PERMISSION_DENIED') })
    const consultas = () => falsa.pedidos.filter((p) => p.rota === ACOES_DE_COMUNICACAO).length
    const antes = consultas()

    await fireEvent.press(screen.getByTestId('documento-enviar'))

    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(consultas()).toBeGreaterThan(antes))
  })

  it('a foto recuperada depois de o Android fechar o app vira o arquivo escolhido', async () => {
    imagePickerEstado.resultadoPendente = { canceled: false, assets: [FOTO] }

    await abrirFormulario()

    expect(await screen.findByText('Arquivo escolhido: estatuto.jpg')).toBeOnTheScreen()
  })

  it('com sucesso, a área de documentos é consultada de novo e o Voltar leva a ela', async () => {
    const falsa = await abrirFormulario()
    await preencher()
    const listas = () => falsa.pedidos.filter((p) => p.rota === LISTA_DE_DOCUMENTOS).length
    const antes = listas()

    await fireEvent.press(screen.getByTestId('documento-enviar'))
    await screen.findByTestId('detalhe-do-documento')
    await waitFor(() => expect(listas()).toBeGreaterThan(antes))
    await fireEvent.press(screen.getByTestId('documento-voltar'))

    expect(await screen.findByTestId('documentos-lista')).toBeOnTheScreen()
  })
})
