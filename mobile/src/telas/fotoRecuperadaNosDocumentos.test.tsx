import { fireEvent, screen } from '@testing-library/react-native'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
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

const FOTO = { uri: 'file:///tmp/folha.jpg', width: 1200, height: 900, fileName: 'folha.jpg' }

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

describe('a foto recuperada volta ao formulário em que foi tirada (RF-170)', () => {
  it('na tela de enviar documento, abre com a foto pendente como arquivo escolhido', async () => {
    imagePickerEstado.resultadoPendente = { canceled: false, assets: [FOTO] }
    await abrirApp(apiDeDocumentos(['ver_documentos', 'enviar_documento']))
    await fireEvent.press(await screen.findByRole('button', { name: 'Documentos' }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Enviar documento' }))

    await screen.findByTestId('enviar-documento')
    expect(await screen.findByText('Arquivo escolhido: folha.jpg')).toBeOnTheScreen()
  })

  it('na tela de registrar ata, abre com a foto pendente como arquivo escolhido', async () => {
    imagePickerEstado.resultadoPendente = { canceled: false, assets: [FOTO] }
    await abrirApp(apiDeDocumentos(['ver_documentos', 'registrar_ata']))
    await fireEvent.press(await screen.findByRole('button', { name: 'Documentos' }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Registrar ata' }))

    await screen.findByTestId('registrar-ata')
    expect(await screen.findByText('Arquivo escolhido: folha.jpg')).toBeOnTheScreen()
  })

  it('no detalhe com nova_versao, abre o formulário com a foto pendente como arquivo escolhido', async () => {
    imagePickerEstado.resultadoPendente = { canceled: false, assets: [FOTO] }
    const falsa = apiDeDocumentos(['ver_documentos'], {
      [LISTA_DE_DOCUMENTOS]: paginaDeDocumentos([documentoDaLista()]),
      [DETALHE_DO_DOCUMENTO]: () => json(200, detalheDoDocumento({ acoes: ['nova_versao', 'arquivar'] })),
    })
    await abrirApp(falsa)
    await fireEvent.press(await screen.findByRole('button', { name: 'Documentos' }))
    await fireEvent.press(await screen.findByTestId(`documento-${ID_DO_DOCUMENTO}`))

    expect(await screen.findByTestId('documento-confirmar-nova_versao')).toBeOnTheScreen()
    expect(await screen.findByText('Arquivo escolhido: folha.jpg')).toBeOnTheScreen()
  })
})
