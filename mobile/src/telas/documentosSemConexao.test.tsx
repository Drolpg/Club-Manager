import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import {
  apiDeDocumentos,
  ARQUIVAR,
  DETALHE_DO_DOCUMENTO,
  detalheDoDocumento,
  documentoDaLista,
  ENVIAR_DOCUMENTO,
  ID_DO_DOCUMENTO,
  LISTA_DE_DOCUMENTOS,
  NOVA_VERSAO,
  paginaDeDocumentos,
  REGISTRAR_ATA,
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

const FAIXA = 'Sem conexão. Você vê o que já foi carregado; as ações voltam com a conexão.'

const desabilitado = (testID: string) => screen.getByTestId(testID).props.accessibilityState?.disabled

async function abrirEm(falsa: ReturnType<typeof apiDeDocumentos>, caminho: string, esperar: string) {
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(caminho as never))
  await screen.findByTestId(esperar)
}

describe('documentos sem conexão (RF-171)', () => {
  it('a lista carregada continua, com Carregar mais bloqueado e a navegação livre', async () => {
    await abrirApp(
      apiDeDocumentos(['ver_documentos', 'enviar_documento', 'registrar_ata'], {
        [LISTA_DE_DOCUMENTOS]: paginaDeDocumentos([documentoDaLista()], true),
      }),
    )
    await fireEvent.press(await screen.findByRole('button', { name: 'Documentos' }))
    await screen.findByText('Estatuto do clube')
    await screen.findByTestId('documentos-carregar-mais')

    await act(async () => definirRede(false))

    expect(await screen.findByText(FAIXA)).toBeOnTheScreen()
    expect(screen.getByText('Estatuto do clube')).toBeOnTheScreen()
    expect(desabilitado('documentos-carregar-mais')).toBe(true)
    expect(desabilitado(`documento-${ID_DO_DOCUMENTO}`)).toBeFalsy()
    expect(desabilitado('documentos-enviar')).toBeFalsy()
    expect(desabilitado('documentos-ata')).toBeFalsy()
  })

  it('no detalhe, abrir a versão, arquivar e Confirmar ficam bloqueados; o digitado fica', async () => {
    const falsa = apiDeDocumentos(['ver_documentos'], {
      [DETALHE_DO_DOCUMENTO]: () => json(200, detalheDoDocumento({ acoes: ['nova_versao', 'arquivar'] })),
      [ARQUIVAR]: () => json(200, detalheDoDocumento({ situacao: 'ARQUIVADO', acoes: [] })),
      [NOVA_VERSAO]: () => json(200, detalheDoDocumento()),
    })
    await abrirEm(falsa, `/documento/${ID_DO_DOCUMENTO}`, 'detalhe-do-documento')
    await fireEvent.press(screen.getByTestId('documento-acao-nova_versao'))
    await fireEvent.changeText(screen.getByTestId('documento-campo-motivo'), 'Correção')

    await act(async () => definirRede(false))

    expect(await screen.findByText(FAIXA)).toBeOnTheScreen()
    expect(desabilitado('documento-abrir-vigente')).toBe(true)
    expect(desabilitado('documento-abrir-versao-1')).toBe(true)
    expect(desabilitado('documento-acao-arquivar')).toBe(true)
    expect(desabilitado('documento-confirmar-nova_versao')).toBe(true)
    expect(desabilitado('documento-acao-nova_versao')).toBeFalsy()
    await fireEvent.press(screen.getByTestId('documento-acao-arquivar'))
    expect(falsa.pedidos.some((p) => p.rota === ARQUIVAR)).toBe(false)
    expect(screen.getByTestId('documento-campo-motivo').props.value).toBe('Correção')
    for (const nome of ['Tirar foto', 'Escolher da galeria', 'Escolher arquivo']) {
      expect(screen.getByRole('button', { name: nome }).props.accessibilityState?.disabled).toBe(true)
    }

    await act(async () => definirRede(true))
    await waitFor(() => expect(desabilitado('documento-confirmar-nova_versao')).toBe(false))
  })

  it('enviar documento bloqueia o envio sem rede e mantém o digitado', async () => {
    const falsa = apiDeDocumentos(['ver_documentos', 'enviar_documento'])
    await abrirEm(falsa, '/documento/novo', 'enviar-documento')
    await fireEvent.changeText(screen.getByTestId('documento-campo-titulo'), 'Estatuto')

    await act(async () => definirRede(false))

    expect(await screen.findByText(FAIXA)).toBeOnTheScreen()
    expect(desabilitado('documento-enviar')).toBe(true)
    expect(screen.getByTestId('documento-campo-titulo').props.value).toBe('Estatuto')
    for (const nome of ['Tirar foto', 'Escolher da galeria', 'Escolher arquivo']) {
      expect(screen.getByRole('button', { name: nome }).props.accessibilityState?.disabled).toBe(true)
    }
    await fireEvent.press(screen.getByTestId('documento-enviar'))
    expect(falsa.pedidos.some((p) => p.rota === ENVIAR_DOCUMENTO)).toBe(false)
  })

  it('registrar ata bloqueia o envio sem rede e mantém o digitado', async () => {
    const falsa = apiDeDocumentos(['ver_documentos', 'registrar_ata'])
    await abrirEm(falsa, '/documento/ata', 'registrar-ata')
    await fireEvent.changeText(screen.getByTestId('ata-data'), '12/12/2026')

    await act(async () => definirRede(false))

    expect(await screen.findByText(FAIXA)).toBeOnTheScreen()
    expect(desabilitado('ata-registrar')).toBe(true)
    expect(screen.getByTestId('ata-data').props.value).toBe('12/12/2026')
    await fireEvent.press(screen.getByTestId('ata-registrar'))
    expect(falsa.pedidos.some((p) => p.rota === REGISTRAR_ATA)).toBe(false)
  })
})
