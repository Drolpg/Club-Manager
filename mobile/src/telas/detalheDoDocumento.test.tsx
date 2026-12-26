import { fireEvent, screen, within } from '@testing-library/react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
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

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrirDetalhe(detalhe: ReturnType<typeof detalheDoDocumento>, resposta = json(200, detalhe)) {
  const falsa = apiDeDocumentos(['ver_documentos'], {
    [LISTA_DE_DOCUMENTOS]: paginaDeDocumentos([documentoDaLista()]),
    [DETALHE_DO_DOCUMENTO]: () => resposta.clone(),
  })
  await abrirApp(falsa)
  await fireEvent.press(await screen.findByRole('button', { name: 'Documentos' }))
  await fireEvent.press(await screen.findByTestId(`documento-${ID_DO_DOCUMENTO}`))
  return falsa
}

describe('detalhe do documento (RF-098, RF-099, RF-139, RF-140)', () => {
  it('mostra os dados e as versões da mais nova para a mais antiga', async () => {
    await abrirDetalhe(detalheDoDocumento())
    const tela = within(await screen.findByTestId('detalhe-do-documento'))

    expect(
      tela.getByText('Documento · Institucional · enviado por Paula Proponente em 02/12/2026'),
    ).toBeOnTheScreen()
    expect(tela.getByText('Versão para consulta')).toBeOnTheScreen()
    expect(tela.getByText('Versão 2 · Vigente')).toBeOnTheScreen()
    expect(tela.getByText('estatuto.pdf · 850 KB')).toBeOnTheScreen()
    expect(tela.getByText('enviada por Paula Proponente em 05/12/2026')).toBeOnTheScreen()
    expect(tela.getByText('Motivo: Correção do artigo 5')).toBeOnTheScreen()
    expect(tela.getByText('Versão 1 · Substituída')).toBeOnTheScreen()
    expect(tela.getByText('estatuto-v1.pdf · 500 KB')).toBeOnTheScreen()
    const versoes = tela.getAllByTestId(/^documento-versao-/).map((v) => v.props.testID)
    expect(versoes).toEqual(['documento-versao-2', 'documento-versao-1'])
    expect(screen.getByRole('header', { name: 'Estatuto do clube' })).toBeOnTheScreen()
  })

  it('a ata mostra a reunião no lugar da categoria', async () => {
    await abrirDetalhe(
      detalheDoDocumento({ tipo: 'ATA', categoria: null, data_da_reuniao: '2026-12-12' }),
    )
    const tela = within(await screen.findByTestId('detalhe-do-documento'))

    expect(
      tela.getByText('Ata · reunião de 12/12/2026 · enviado por Paula Proponente em 02/12/2026'),
    ).toBeOnTheScreen()
  })

  it('mostra os comunicados que indexam, só os títulos e só quando há', async () => {
    await abrirDetalhe(
      detalheDoDocumento({ comunicados: [{ id: 'c1', titulo: 'Assembleia de janeiro' }] }),
    )
    const tela = within(await screen.findByTestId('detalhe-do-documento'))

    expect(tela.getByText('Comunicados que indexam')).toBeOnTheScreen()
    expect(tela.getByText('Assembleia de janeiro')).toBeOnTheScreen()
    const titulo = tela.getByRole('button', { name: 'Assembleia de janeiro' })
    await fireEvent.press(titulo)
    expect(screen).toHavePathname('/comunicado/c1')
  })

  it('sem comunicados, a seção não aparece', async () => {
    await abrirDetalhe(detalheDoDocumento())
    const tela = within(await screen.findByTestId('detalhe-do-documento'))

    expect(tela.queryByText('Comunicados que indexam')).toBeNull()
  })

  it('os botões são os de acoes, na ordem da API, sem código desconhecido', async () => {
    await abrirDetalhe(detalheDoDocumento({ acoes: ['arquivar', 'nova_versao', 'codigo_novo'] }))
    const tela = within(await screen.findByTestId('detalhe-do-documento'))

    const botoes = tela.getAllByTestId(/^documento-acao-/).map((b) => b.props.testID)
    expect(botoes).toEqual(['documento-acao-arquivar', 'documento-acao-nova_versao'])
    expect(tela.getByRole('button', { name: 'Arquivar' })).toBeOnTheScreen()
    expect(tela.getByRole('button', { name: 'Enviar nova versão' })).toBeOnTheScreen()
    expect(tela.queryByText('codigo_novo')).toBeNull()
  })

  it('sem acoes, não há botão de ação, só o de abrir o arquivo', async () => {
    await abrirDetalhe(detalheDoDocumento({ acoes: [] }))
    const tela = within(await screen.findByTestId('detalhe-do-documento'))

    expect(tela.queryAllByTestId(/^documento-acao-/)).toHaveLength(0)
    expect(tela.getByRole('button', { name: 'Abrir a versão vigente' })).toBeOnTheScreen()
  })

  it('a recusa da API mostra só o texto do código', async () => {
    await abrirDetalhe(detalheDoDocumento(), erroDaApi(403, 'PERMISSION_DENIED')())

    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    expect(screen.queryByTestId('detalhe-do-documento')).toBeNull()
  })
})
