import { fireEvent, screen, waitFor } from '@testing-library/react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  apiDeDocumentos,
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

async function abrirLista(falsa: ReturnType<typeof apiDeDocumentos>) {
  await abrirApp(falsa)
  await fireEvent.press(await screen.findByRole('button', { name: 'Documentos' }))
  await screen.findByRole('header', { name: 'Documentos' })
}

function listas(falsa: ReturnType<typeof apiDeDocumentos>) {
  return falsa.pedidos.filter((p) => p.rota === LISTA_DE_DOCUMENTOS)
}

describe('lista de documentos e atas (RF-167, RF-098, RF-099)', () => {
  it('lista de 20 em 20 com os dados do documento e a situação', async () => {
    const falsa = apiDeDocumentos(['ver_documentos'], {
      [LISTA_DE_DOCUMENTOS]: paginaDeDocumentos([documentoDaLista({ situacao: 'ARQUIVADO' })]),
    })
    await abrirLista(falsa)

    const item = await screen.findByTestId(`documento-${ID_DO_DOCUMENTO}`)

    expect(screen.getByText('Estatuto do clube')).toBeOnTheScreen()
    expect(
      screen.getByText('Documento · Institucional · versão 2 · enviado por Paula Proponente'),
    ).toBeOnTheScreen()
    expect(screen.getByText('Versão para consulta')).toBeOnTheScreen()
    expect(screen.getByText('Arquivado')).toBeOnTheScreen()
    expect(item).toBeOnTheScreen()
    expect(listas(falsa)[0]?.parametros.get('limite')).toBe('20')
  })

  it('a ata mostra a reunião recortada do texto, sem categoria', async () => {
    await abrirLista(
      apiDeDocumentos(['ver_documentos'], { [LISTA_DE_DOCUMENTOS]: paginaDeDocumentos([ataDaLista()]) }),
    )

    expect(await screen.findByText('Ata da reunião de dezembro')).toBeOnTheScreen()
    expect(
      screen.getByText('Ata · reunião de 12/12/2026 · versão 1 · enviado por Paula Proponente'),
    ).toBeOnTheScreen()
  })

  it('carrega mais pelo cursor, com o ID do último documento', async () => {
    const segunda = documentoDaLista({ id: 'doc-2', titulo: 'Regimento interno' })
    const falsa = apiDeDocumentos(['ver_documentos'], {
      [LISTA_DE_DOCUMENTOS]: (pedido) =>
        new URL(pedido.url).searchParams.get('antes')
          ? json(200, { itens: [segunda], tem_mais: false })
          : json(200, { itens: [documentoDaLista()], tem_mais: true }),
    })
    await abrirLista(falsa)
    await screen.findByText('Estatuto do clube')

    await fireEvent.press(screen.getByRole('button', { name: 'Carregar mais' }))

    expect(await screen.findByText('Regimento interno')).toBeOnTheScreen()
    expect(listas(falsa)[1]?.parametros.get('antes')).toBe(ID_DO_DOCUMENTO)
    expect(screen.queryByRole('button', { name: 'Carregar mais' })).toBeNull()
  })

  it('sem resultados, mostra a mensagem', async () => {
    await abrirLista(apiDeDocumentos(['ver_documentos']))

    expect(await screen.findByText('Nenhum documento encontrado.')).toBeOnTheScreen()
  })

  it('o toque abre o detalhe do documento', async () => {
    await abrirLista(
      apiDeDocumentos(['ver_documentos'], {
        [LISTA_DE_DOCUMENTOS]: paginaDeDocumentos([ataDaLista()]),
      }),
    )

    await fireEvent.press(await screen.findByTestId(`documento-${ID_DA_ATA}`))

    await waitFor(() => expect(screen.queryByTestId('documentos-lista')).toBeNull())
  })

  it('a falha da primeira página mostra o texto do erro e tenta de novo', async () => {
    let falhar = true
    const falsa = apiDeDocumentos(['ver_documentos'], {
      [LISTA_DE_DOCUMENTOS]: () =>
        falhar
          ? erroDaApi(500, 'ERRO_NA_LISTA', 'A lista não abriu.')()
          : json(200, { itens: [documentoDaLista()], tem_mais: false }),
    })
    await abrirLista(falsa)
    expect(await screen.findByText('A lista não abriu.')).toBeOnTheScreen()
    falhar = false

    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))

    expect(await screen.findByText('Estatuto do clube')).toBeOnTheScreen()
  })
})
