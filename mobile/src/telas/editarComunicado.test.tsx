import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  apiDoFeed,
  DETALHE_DO_COMUNICADO,
  detalheDoComunicado,
  documentoDoComunicado,
  EDITAR,
  ID_DO_COMUNICADO,
} from '@/test/comunicadosFalsos'
import {
  ataDaLista,
  documentoDaLista,
  ID_DA_ATA,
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

const ID_DO_ANTIGO = '0b9e4f2a-0000-4000-8000-0000000000d9'

function atual() {
  return detalheDoComunicado({
    titulo: 'Assembleia de dezembro',
    texto: 'Convocação para a reunião.',
    acoes: ['editar_comunicado', 'reagir', 'comentar'],
    documentos: [
      documentoDoComunicado({ id: ID_DO_DOCUMENTO }),
      documentoDoComunicado({ id: ID_DO_ANTIGO, titulo: 'Regimento antigo', situacao: 'ARQUIVADO' }),
    ],
  })
}

async function abrirEdicao(extras: Record<string, Responder> = {}) {
  const falsa = apiDoFeed(['ver_feed', 'ver_documentos'], {
    [DETALHE_DO_COMUNICADO]: () => json(200, atual()),
    [LISTA_DE_DOCUMENTOS]: paginaDeDocumentos([documentoDaLista(), ataDaLista()]),
    [EDITAR]: () => json(200, { ...atual(), titulo: 'Título novo', editado: true }),
    ...extras,
  })
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(`/comunicado/${ID_DO_COMUNICADO}`))
  await fireEvent.press(await screen.findByTestId('comunicado-acao-editar_comunicado'))
  await screen.findByTestId('editar-comunicado')
  return falsa
}

describe('editar comunicado (RF-167, RF-135)', () => {
  it('a tela traz título, texto e os documentos marcados, sem o tipo', async () => {
    await abrirEdicao()

    expect(screen.getByRole('header', { name: 'Editar comunicado' })).toBeOnTheScreen()
    expect(screen.getByLabelText('Título').props.value).toBe('Assembleia de dezembro')
    expect(screen.getByLabelText('Texto').props.value).toBe('Convocação para a reunião.')
    expect(screen.queryByTestId('comunicado-tipo-COMUNICADO')).toBeNull()
    expect(screen.queryByTestId('comunicado-tipo-PAUTA')).toBeNull()
    expect(
      await screen.findByRole('checkbox', { name: 'Estatuto do clube', checked: true }),
    ).toBeOnTheScreen()
    expect(
      screen.getByRole('checkbox', { name: 'Regimento antigo, Arquivado', checked: true }),
    ).toBeOnTheScreen()
    expect(
      await screen.findByRole('checkbox', { name: 'Ata da reunião de dezembro', checked: false }),
    ).toBeOnTheScreen()
    const ordem = screen
      .getAllByTestId(/^comunicado-documento-escolha-/)
      .map((item) => String(item.props.testID).replace('comunicado-documento-escolha-', ''))
    expect(ordem).toEqual([ID_DO_DOCUMENTO, ID_DO_ANTIGO, ID_DA_ATA])
  })

  it('Salvar edição envia a lista inteira e volta ao detalhe com o aviso', async () => {
    const falsa = await abrirEdicao()
    await screen.findByTestId(`comunicado-documento-escolha-${ID_DA_ATA}`)

    await fireEvent.changeText(screen.getByLabelText('Título'), 'Título novo')
    await fireEvent.changeText(screen.getByLabelText('Texto'), 'Texto novo.')
    await fireEvent.press(screen.getByTestId(`comunicado-documento-escolha-${ID_DO_DOCUMENTO}`))
    await fireEvent.press(screen.getByTestId(`comunicado-documento-escolha-${ID_DA_ATA}`))
    await fireEvent.press(screen.getByTestId('comunicado-salvar-edicao'))

    expect(await screen.findByTestId('detalhe-do-comunicado')).toBeOnTheScreen()
    expect(await screen.findByText('Pronto: o comunicado foi atualizado.')).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'Título novo' })).toBeOnTheScreen()
    expect(screen.getByText(/ · editado$/)).toBeOnTheScreen()
    expect(screen.queryByTestId('editar-comunicado')).toBeNull()
    expect(falsa.pedidos.filter((p) => p.rota === EDITAR).map((p) => p.corpo)).toEqual([
      { titulo: 'Título novo', texto: 'Texto novo.', documentos_ids: [ID_DO_ANTIGO, ID_DA_ATA] },
    ])
  })

  it('COMUNICADO_NAO_PUBLICADO mostra o texto e consulta o comunicado de novo', async () => {
    const falsa = await abrirEdicao({ [EDITAR]: erroDaApi(422, 'COMUNICADO_NAO_PUBLICADO') })
    await screen.findByRole('checkbox', { name: 'Estatuto do clube' })
    const antes = falsa.pedidos.filter((p) => p.rota === DETALHE_DO_COMUNICADO).length
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Digitado')

    await fireEvent.press(screen.getByTestId('comunicado-salvar-edicao'))

    expect(await screen.findByText('O comunicado não está publicado.')).toBeOnTheScreen()
    await waitFor(() =>
      expect(falsa.pedidos.filter((p) => p.rota === DETALHE_DO_COMUNICADO).length).toBeGreaterThan(antes),
    )
    expect(screen.getByLabelText('Título').props.value).toBe('Digitado')
  })

  it('os erros por campo aparecem abaixo deles', async () => {
    await abrirEdicao({
      [EDITAR]: erroDaApi(400, 'VALIDATION_ERROR', 'Os dados enviados são inválidos.', {
        titulo: ['Informe o título.'],
        texto: ['Informe o texto.'],
        documentos_ids: ['Não se vincula documento arquivado.'],
      }),
    })
    await screen.findByRole('checkbox', { name: 'Estatuto do clube' })

    await fireEvent.press(screen.getByTestId('comunicado-salvar-edicao'))

    expect(await screen.findByText('Informe o título.')).toBeOnTheScreen()
    expect(screen.getByText('Informe o texto.')).toBeOnTheScreen()
    expect(screen.getByText('Não se vincula documento arquivado.')).toBeOnTheScreen()
  })
})
