import { act, fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'
import { StyleSheet } from 'react-native'

import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import {
  apiDeDocumentos,
  DETALHE_DO_DOCUMENTO,
  detalheDoDocumento,
  documentoDaLista,
  ID_DO_DOCUMENTO,
  LISTA_DE_DOCUMENTOS,
  paginaDeDocumentos,
} from '@/test/documentosFalsos'
import { json } from '@/test/apiFalsa'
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

type Elemento = { props: { style?: unknown; accessibilityLabel?: unknown; accessibilityRole?: unknown } }

function conferirAlvo(elemento: Elemento, minimo = 44) {
  const plano = StyleSheet.flatten(elemento.props.style as never) ?? {}
  expect(plano.minHeight).toBeGreaterThanOrEqual(minimo)
  expect(String(elemento.props.accessibilityLabel ?? '').length).toBeGreaterThan(0)
  expect(typeof elemento.props.accessibilityRole).toBe('string')
}

const TODAS = ['ver_documentos', 'enviar_documento', 'registrar_ata']

describe('acessibilidade dos documentos (RNF-21)', () => {
  it('a área e a lista: botões, itens, filtros e Carregar mais têm alvo, papel e rótulo', async () => {
    await abrirApp(
      apiDeDocumentos(TODAS, { [LISTA_DE_DOCUMENTOS]: paginaDeDocumentos([documentoDaLista()], true) }),
    )
    await fireEvent.press(await screen.findByRole('button', { name: 'Documentos' }))
    const item = await screen.findByTestId(`documento-${ID_DO_DOCUMENTO}`)

    conferirAlvo(item)
    expect(String(item.props.accessibilityLabel)).toContain('Estatuto do clube')
    expect(String(item.props.accessibilityLabel)).toContain('versão 2')
    expect(screen.getByText('Estatuto do clube').props.numberOfLines).toBeUndefined()
    conferirAlvo(screen.getByTestId('documentos-voltar'))
    conferirAlvo(screen.getByTestId('documentos-enviar'))
    conferirAlvo(screen.getByTestId('documentos-ata'))
    conferirAlvo(await screen.findByTestId('documentos-carregar-mais'))
    conferirAlvo(screen.getByTestId('documentos-filtros'))
    await fireEvent.press(screen.getByTestId('documentos-filtros'))
    conferirAlvo(screen.getByTestId('documentos-filtro-tipo-ATA'))
    conferirAlvo(screen.getByTestId('documentos-filtro-arquivados'))
    conferirAlvo(screen.getByTestId('documentos-limpar-filtros'))
    expect(screen.getByLabelText('Buscar por título')).toBeOnTheScreen()
  })

  it('o detalhe: Voltar, abrir cada versão e as ações têm alvo, papel e rótulo', async () => {
    await abrirApp(
      apiDeDocumentos(['ver_documentos'], {
        [DETALHE_DO_DOCUMENTO]: () => json(200, detalheDoDocumento({ acoes: ['nova_versao', 'arquivar'] })),
      }),
    )
    await screen.findByText(/^Olá/)
    await act(async () => router.push(`/documento/${ID_DO_DOCUMENTO}`))
    await screen.findByTestId('detalhe-do-documento')

    conferirAlvo(screen.getByTestId('documento-voltar'))
    conferirAlvo(screen.getByTestId('documento-abrir-vigente'))
    conferirAlvo(screen.getByTestId('documento-abrir-versao-1'))
    conferirAlvo(screen.getByTestId('documento-abrir-versao-2'))
    conferirAlvo(screen.getByTestId('documento-acao-arquivar'))
    conferirAlvo(screen.getByTestId('documento-acao-nova_versao'))
    await fireEvent.press(screen.getByTestId('documento-acao-nova_versao'))
    conferirAlvo(screen.getByTestId('documento-confirmar-nova_versao'))
    conferirAlvo(screen.getByTestId('documento-fechar-nova_versao'))
    expect(screen.getByLabelText('Motivo')).toBeOnTheScreen()
    expect(screen.getByText('Versão 2 · Vigente').props.numberOfLines).toBeUndefined()
  })

  it('os formulários de enviar documento e registrar ata: campos, aviso e botões', async () => {
    await abrirApp(apiDeDocumentos(TODAS))
    await screen.findByText(/^Olá/)
    await act(async () => router.push('/documento/novo'))
    await screen.findByTestId('enviar-documento')

    for (const rotulo of ['Título', 'Descrição (opcional)']) {
      expect(screen.getByLabelText(rotulo)).toBeOnTheScreen()
    }
    expect(screen.getByTestId('documento-aviso').props.numberOfLines).toBeUndefined()
    conferirAlvo(screen.getByTestId('documento-novo-voltar'))
    conferirAlvo(screen.getByTestId('documento-enviar'))
    conferirAlvo(screen.getByRole('button', { name: 'Tirar foto' }))

    await act(async () => router.push('/documento/ata'))
    await screen.findByTestId('registrar-ata')
    for (const rotulo of ['Título', 'Descrição (opcional)', 'Data da reunião (dd/mm/aaaa)']) {
      expect(screen.getAllByLabelText(rotulo).length).toBeGreaterThan(0)
    }
    conferirAlvo(screen.getByTestId('documento-ata-voltar'))
    conferirAlvo(screen.getByTestId('ata-registrar'))
  })
})
