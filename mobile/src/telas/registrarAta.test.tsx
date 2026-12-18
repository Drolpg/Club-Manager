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
  detalheDoDocumento,
  ID_DA_ATA,
  LISTA_DE_DOCUMENTOS,
  REGISTRAR_ATA,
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

const FOTO = { uri: 'file:///tmp/ata.jpg', width: 1200, height: 900, fileName: 'ata.jpg' }
const PDF = { uri: 'file:///tmp/ata.pdf', name: 'ata.pdf', mimeType: 'application/pdf' }
const DETALHE_DA_ATA = `GET /api/v1/comunicacao/documentos/${ID_DA_ATA}/`

function ataCriada() {
  return detalheDoDocumento({
    id: ID_DA_ATA,
    tipo: 'ATA',
    titulo: 'Ata da reunião de dezembro',
    descricao: 'Deliberações do mês',
    categoria: null,
    data_da_reuniao: '2026-12-12',
    versao_atual: 1,
    versoes: [
      versaoDoDocumento({
        numero: 1,
        situacao: 'VIGENTE',
        nome: 'ata.jpg',
        mime: 'image/jpeg',
        tamanho: 420000,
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

async function abrirFormulario(extras: Record<string, () => Response | Promise<Response>> = {}) {
  const falsa = apiDeDocumentos(['ver_documentos', 'registrar_ata'], {
    [REGISTRAR_ATA]: () => json(201, ataCriada()),
    [DETALHE_DA_ATA]: () => json(200, ataCriada()),
    ...extras,
  })
  await abrirApp(falsa)
  await fireEvent.press(await screen.findByRole('button', { name: 'Documentos' }))
  await fireEvent.press(await screen.findByRole('button', { name: 'Registrar ata' }))
  await screen.findByTestId('registrar-ata')
  return falsa
}

async function preencher() {
  await fireEvent.changeText(screen.getByLabelText('Título'), 'Ata da reunião de dezembro')
  await fireEvent.changeText(screen.getByLabelText('Descrição (opcional)'), 'Deliberações do mês')
  await fireEvent.changeText(screen.getByLabelText('Data da reunião (dd/mm/aaaa)'), '12/12/2026')
}

function enviado(falsa: Awaited<ReturnType<typeof abrirFormulario>>) {
  return falsa.pedidos.find((p) => p.rota === REGISTRAR_ATA)
}

describe('registrar ata (RF-099, RF-170)', () => {
  it('envia multipart com a data convertida para AAAA-MM-DD', async () => {
    imagePickerEstado.resultadoCamera = { canceled: false, assets: [FOTO] }
    const falsa = await abrirFormulario()
    await preencher()

    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    expect(await screen.findByText('Arquivo escolhido: ata.jpg')).toBeOnTheScreen()
    expect(enviosNoCache()).toHaveLength(1)
    await fireEvent.press(screen.getByTestId('ata-registrar'))

    expect(await screen.findByTestId('detalhe-do-documento')).toBeOnTheScreen()
    const campos = enviado(falsa)?.camposMultipart
    expect(campos).toMatchObject({
      titulo: 'Ata da reunião de dezembro',
      descricao: 'Deliberações do mês',
      data_da_reuniao: '2026-12-12',
    })
    expect(campos).not.toHaveProperty('categoria_id')
    const parte = campos?.arquivo as { name: string; type: string }
    expect(parte.name).toBe('ata.jpg')
    expect(parte.type).toBe('image/jpeg')
  })

  it('envia também pela galeria e por arquivo PDF', async () => {
    imagePickerEstado.resultadoGaleria = { canceled: false, assets: [FOTO] }
    const falsa = await abrirFormulario()
    await preencher()
    await fireEvent.press(screen.getByRole('button', { name: 'Escolher da galeria' }))
    await screen.findByText('Arquivo escolhido: ata.jpg')
    await fireEvent.press(screen.getByRole('button', { name: 'Trocar' }))
    documentPickerEstado.resultado = { canceled: false, assets: [PDF] }

    await fireEvent.press(screen.getByRole('button', { name: 'Escolher arquivo' }))
    expect(await screen.findByText('Arquivo escolhido: ata.pdf')).toBeOnTheScreen()
    await fireEvent.press(screen.getByTestId('ata-registrar'))

    await screen.findByTestId('detalhe-do-documento')
    const parte = enviado(falsa)?.camposMultipart?.arquivo as { name: string; type: string }
    expect(parte.name).toBe('ata.pdf')
    expect(parte.type).toBe('application/pdf')
  })

  it('o aviso de dado pessoal vem antes do arquivo, palavra por palavra', async () => {
    await abrirFormulario()

    expect(
      screen.getByText(
        'Este documento ficará visível a todos os diretores. Não envie dado pessoal desnecessário.',
      ),
    ).toBeOnTheScreen()
    const ordem = screen
      .getAllByTestId(/^(documento-aviso|ata-arquivo-comprovante)$/)
      .map((e) => e.props.testID)
    expect(ordem).toEqual(['documento-aviso', 'ata-arquivo-comprovante'])
  })

  it('data vazia fica fora e o erro aparece na data', async () => {
    const detalhes = {
      titulo: ['Informe o título.'],
      data_da_reuniao: ['Informe a data da reunião.'],
      arquivo: ['Envie um arquivo de documento válido.'],
    }
    const falsa = await abrirFormulario({
      [REGISTRAR_ATA]: erroDaApi(400, 'VALIDATION_ERROR', 'Entrada inválida.', detalhes),
    })

    await fireEvent.press(screen.getByTestId('ata-registrar'))

    expect(await screen.findByText('Informe o título.')).toBeOnTheScreen()
    expect(screen.getByText('Informe a data da reunião.')).toBeOnTheScreen()
    const doArquivo = within(screen.getByTestId('ata-arquivo-comprovante'))
    expect(doArquivo.getByText('Envie um arquivo de documento válido.')).toBeOnTheScreen()
    expect(enviado(falsa)?.camposMultipart).toEqual({ descricao: '' })
    expect(screen.queryByTestId('detalhe-do-documento')).toBeNull()
  })

  it('data futura mostra a mensagem da API', async () => {
    await abrirFormulario({
      [REGISTRAR_ATA]: erroDaApi(422, 'DATA_FUTURA', 'A data da reunião não pode estar no futuro.'),
    })
    await preencher()

    await fireEvent.press(screen.getByTestId('ata-registrar'))

    expect(await screen.findByText('A data da reunião não pode estar no futuro.')).toBeOnTheScreen()
  })

  it('um 403 mostra o texto e reconsulta as ações gerais', async () => {
    const falsa = await abrirFormulario({ [REGISTRAR_ATA]: erroDaApi(403, 'PERMISSION_DENIED') })
    const consultas = () => falsa.pedidos.filter((p) => p.rota === ACOES_DE_COMUNICACAO).length
    const antes = consultas()

    await fireEvent.press(screen.getByTestId('ata-registrar'))

    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(consultas()).toBeGreaterThan(antes))
  })

  it('com sucesso troca pela ata criada', async () => {
    imagePickerEstado.resultadoCamera = { canceled: false, assets: [FOTO] }
    const falsa = await abrirFormulario()
    await preencher()
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    await screen.findByText('Arquivo escolhido: ata.jpg')
    const listas = () => falsa.pedidos.filter((p) => p.rota === LISTA_DE_DOCUMENTOS).length
    const antes = listas()

    await fireEvent.press(screen.getByTestId('ata-registrar'))

    const detalhe = within(await screen.findByTestId('detalhe-do-documento'))
    expect(
      detalhe.getByText('Ata · reunião de 12/12/2026 · enviado por Paula Proponente em 02/12/2026'),
    ).toBeOnTheScreen()
    expect(enviosNoCache()).toEqual([])
    await waitFor(() => expect(listas()).toBeGreaterThan(antes))
    await fireEvent.press(screen.getByTestId('documento-voltar'))
    expect(await screen.findByTestId('documentos-lista')).toBeOnTheScreen()
  })
})
