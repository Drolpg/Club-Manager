import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { arquivosEnvioEstado, imagePickerEstado, limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  apiDeDocumentos,
  ARQUIVO_VIGENTE,
  DETALHE_DO_DOCUMENTO,
  detalheDoDocumento,
  documentoDaLista,
  ID_DO_DOCUMENTO,
  LISTA_DE_DOCUMENTOS,
  paginaDeDocumentos,
} from '@/test/documentosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'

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
jest.mock('expo-crypto', () => ({ randomUUID: () => '0190a0b0-0000-4000-8000-00000000cccc' }))

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
  definirRede(true)
})

const FOTO = { uri: 'file:///tmp/estatuto.jpg', width: 1200, height: 900, fileName: 'estatuto.jpg' }
const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])
const comPdf = () => new Response(PDF, { status: 200, headers: { 'Content-Type': 'application/pdf' } })

function enviosNoCache(): string[] {
  return [...arquivosEnvioEstado.gravados.keys()].filter((k) => k.startsWith('file:///cache/envios/'))
}

async function abrirEm(falsa: ReturnType<typeof apiDeDocumentos>, caminho: string, esperar: string) {
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(caminho as never))
  await screen.findByTestId(esperar)
}

async function tirarFoto() {
  imagePickerEstado.resultadoCamera = { canceled: false, assets: [FOTO] }
  await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
  await screen.findByText(/^Arquivo escolhido:/)
  expect(enviosNoCache()).toHaveLength(1)
}

describe('segurança dos documentos e das atas (RNF-07, RNF-17, ADR-025)', () => {
  it('enviar documento apaga a cópia ao remover, ao trocar e ao sair da tela', async () => {
    const falsa = apiDeDocumentos(['ver_documentos', 'enviar_documento'])
    await abrirEm(falsa, '/documento/novo', 'enviar-documento')
    await tirarFoto()
    await fireEvent.press(screen.getByRole('button', { name: 'Remover' }))
    expect(enviosNoCache()).toEqual([])

    await tirarFoto()
    await fireEvent.press(screen.getByRole('button', { name: 'Trocar' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    await waitFor(() => expect(enviosNoCache()).toHaveLength(1))
    await fireEvent.press(screen.getByTestId('documento-novo-voltar'))
    await fireEvent.press(await screen.findByTestId('descarte-confirmar'))

    await waitFor(() => expect(enviosNoCache()).toEqual([]))
  })

  it('registrar ata apaga a cópia ao remover e ao sair da tela', async () => {
    await abrirEm(apiDeDocumentos(['ver_documentos', 'registrar_ata']), '/documento/ata', 'registrar-ata')
    await tirarFoto()
    await fireEvent.press(screen.getByRole('button', { name: 'Remover' }))
    expect(enviosNoCache()).toEqual([])

    await tirarFoto()
    await fireEvent.press(screen.getByTestId('documento-ata-voltar'))
    await fireEvent.press(await screen.findByTestId('descarte-confirmar'))

    await waitFor(() => expect(enviosNoCache()).toEqual([]))
  })

  it('a nova versão apaga a cópia ao fechar o formulário', async () => {
    const falsa = apiDeDocumentos(['ver_documentos'], {
      [DETALHE_DO_DOCUMENTO]: () => json(200, detalheDoDocumento({ acoes: ['nova_versao'] })),
    })
    await abrirEm(falsa, `/documento/${ID_DO_DOCUMENTO}`, 'detalhe-do-documento')
    await fireEvent.press(screen.getByTestId('documento-acao-nova_versao'))
    await tirarFoto()

    await fireEvent.press(screen.getByTestId('documento-fechar-nova_versao'))
    await fireEvent.press(await screen.findByTestId('descarte-confirmar'))

    await waitFor(() => expect(enviosNoCache()).toEqual([]))
  })

  it('o arquivo aberto fica só em cache/anexos, com nome opaco, e nada vai para outra pasta', async () => {
    const falsa = apiDeDocumentos(['ver_documentos'], {
      [DETALHE_DO_DOCUMENTO]: () => json(200, detalheDoDocumento()),
      [ARQUIVO_VIGENTE]: comPdf,
    })
    await abrirEm(falsa, `/documento/${ID_DO_DOCUMENTO}`, 'detalhe-do-documento')

    await fireEvent.press(screen.getByTestId('documento-abrir-vigente'))

    await waitFor(() => expect(arquivosEnvioEstado.visualizados).toHaveLength(1))
    const gravados = [...arquivosEnvioEstado.gravados.keys()]
    expect(gravados).toEqual(['file:///cache/anexos/0190a0b0-0000-4000-8000-00000000cccc.pdf'])
    expect(gravados[0]).not.toContain('estatuto')
  })

  it('todo pedido da comunicação leva o token e no-store, e nada vai para o log', async () => {
    const registros = [
      jest.spyOn(console, 'log').mockImplementation(() => undefined),
      jest.spyOn(console, 'info').mockImplementation(() => undefined),
      jest.spyOn(console, 'warn').mockImplementation(() => undefined),
      jest.spyOn(console, 'error').mockImplementation(() => undefined),
    ]
    const falsa = apiDeDocumentos(['ver_documentos'], {
      [LISTA_DE_DOCUMENTOS]: paginaDeDocumentos([documentoDaLista()]),
      [DETALHE_DO_DOCUMENTO]: () => json(200, detalheDoDocumento()),
      [ARQUIVO_VIGENTE]: comPdf,
    })
    await abrirApp(falsa)
    await fireEvent.press(await screen.findByRole('button', { name: 'Documentos' }))
    await fireEvent.press(await screen.findByTestId(`documento-${ID_DO_DOCUMENTO}`))
    await fireEvent.press(await screen.findByTestId('documento-abrir-vigente'))
    await waitFor(() => expect(arquivosEnvioEstado.visualizados).toHaveLength(1))

    const pedidos = falsa.fetch.mock.calls
      .map(([pedido]) => pedido)
      .filter((pedido) => new URL(pedido.url).pathname.includes('/comunicacao/'))
    expect(pedidos.length).toBeGreaterThanOrEqual(3)
    for (const pedido of pedidos) {
      expect(pedido.headers.get('Authorization')).toBe('Bearer cma_guardado')
      expect(pedido.headers.get('Cache-Control')).toBe('no-store')
    }
    const texto = JSON.stringify(registros.flatMap((registro) => registro.mock.calls))
    for (const segredo of ['cma_guardado', 'estatuto', 'Estatuto do clube']) {
      expect(texto).not.toContain(segredo)
    }
  })
})
