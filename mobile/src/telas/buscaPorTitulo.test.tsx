// A busca por título: à vista na lista de documentos, e na escolha de documentos do comunicado.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  acoesDoFeed,
  apiDoFeed,
  DETALHE_DO_COMUNICADO,
  detalheDoComunicado,
  ID_DO_COMUNICADO,
  PUBLICAR,
} from '@/test/comunicadosFalsos'
import { apiDeDocumentos, documentoDaLista, LISTA_DE_DOCUMENTOS } from '@/test/documentosFalsos'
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

const documento = (final: string, titulo: string) =>
  documentoDaLista({ id: `0190f000-0000-7000-8000-0000000000${final}`, titulo })
const ESTATUTO = documento('d1', 'Estatuto do clube')
const REGIMENTO = documento('d2', 'Regimento interno')

/** A API procura pelo título; o app só mostra o que ela devolve. */
const lista = (pedido: Request) => {
  const titulo = new URL(pedido.url).searchParams.get('titulo')
  const itens = [ESTATUTO, REGIMENTO].filter((item) => !titulo || item.titulo.includes(titulo))
  return json(200, { itens, tem_mais: false })
}

const BUSCA = 'Buscar por título'
const titulos = (api: ReturnType<typeof apiDeDocumentos>) =>
  api.pedidos.filter((p) => p.rota === LISTA_DE_DOCUMENTOS).map((p) => p.parametros.get('titulo'))

it('em Documentos, a busca está sempre à vista, e "Limpar filtros" também a limpa', async () => {
  const api = apiDeDocumentos(['ver_documentos'], { [LISTA_DE_DOCUMENTOS]: lista })
  await abrirApp(api)
  await fireEvent.press(await screen.findByRole('button', { name: 'Documentos' }))
  await screen.findByText('Regimento interno')

  await fireEvent.changeText(screen.getByLabelText(BUSCA), 'Estatuto')

  await waitFor(() => expect(titulos(api).at(-1)).toBe('Estatuto'))
  await waitFor(() => expect(screen.queryByText('Regimento interno')).toBeNull())
  expect(screen.queryByTestId('documentos-painel-de-filtros')).toBeNull()

  await fireEvent.press(screen.getByTestId('documentos-filtros'))
  await fireEvent.press(await screen.findByTestId('documentos-limpar-filtros'))
  expect(screen.getByLabelText(BUSCA)).toHaveDisplayValue('')
  expect(await screen.findByText('Regimento interno')).toBeOnTheScreen()
})

describe('ao anexar documentos no comunicado', () => {
  async function abrir(documentos: (pedido: Request) => Response = lista) {
    const api = apiDoFeed(acoesDoFeed('publicar_comunicado'), {
      [LISTA_DE_DOCUMENTOS]: documentos,
      [PUBLICAR]: () => json(201, detalheDoComunicado()),
    })
    await abrirApp(api)
    await fireEvent.press(await screen.findByRole('button', { name: 'Feed' }))
    await fireEvent.press(await screen.findByTestId('feed-publicar'))
    await screen.findByRole('header', { name: 'Documentos da aba' })
    return api
  }

  it('a API procura pelo título, e o que já foi marcado continua à vista e vai no envio', async () => {
    const api = await abrir()
    await fireEvent.press(await screen.findByRole('checkbox', { name: 'Estatuto do clube' }))

    await fireEvent.changeText(screen.getByLabelText(BUSCA), 'Regimento')
    await waitFor(() => expect(titulos(api).at(-1)).toBe('Regimento'))

    await fireEvent.press(await screen.findByRole('checkbox', { name: 'Regimento interno' }))
    expect(screen.getByRole('checkbox', { name: 'Estatuto do clube', checked: true })).toBeOnTheScreen()
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Regras')
    await fireEvent.press(screen.getByTestId('comunicado-publicar'))
    await waitFor(() =>
      expect(api.pedidos.find((p) => p.rota === PUBLICAR)?.corpo).toMatchObject({
        documentos_ids: [ESTATUTO.id, REGIMENTO.id],
      }),
    )
  })

  it('sem resultado, diz isso e mantém o campo; apagar a busca traz tudo de volta', async () => {
    await abrir()
    await screen.findByRole('checkbox', { name: 'Estatuto do clube' })

    await fireEvent.changeText(screen.getByLabelText(BUSCA), 'Contrato')
    expect(await screen.findByText('Nenhum documento encontrado.')).toBeOnTheScreen()
    await fireEvent.changeText(screen.getByLabelText(BUSCA), '')

    expect(await screen.findByRole('checkbox', { name: 'Regimento interno' })).toBeOnTheScreen()
  })

  it('sem documento nenhum na aba, não há o que buscar', async () => {
    await abrir(() => json(200, { itens: [], tem_mais: false }))

    expect(await screen.findByText('Nenhum documento vigente na aba.')).toBeOnTheScreen()
    expect(screen.queryByLabelText(BUSCA)).toBeNull()
  })

  it('na edição, o já ligado aparece uma vez só, e a falha da busca é dita', async () => {
    const buscaQueFalha = (pedido: Request) =>
      new URL(pedido.url).searchParams.get('titulo') === 'Falha'
        ? erroDaApi(500, 'INTERNAL_ERROR', 'A busca falhou.')()
        : lista(pedido)
    const ligado = { id: ESTATUTO.id, titulo: ESTATUTO.titulo, situacao: 'VIGENTE' }
    await abrirApp(
      apiDoFeed(acoesDoFeed(), {
        [LISTA_DE_DOCUMENTOS]: buscaQueFalha,
        [DETALHE_DO_COMUNICADO]: () => json(200, { ...detalheDoComunicado(), documentos: [ligado] }),
      }),
    )
    await screen.findByText(/^Olá/)
    await act(async () => router.push(`/comunicado/${ID_DO_COMUNICADO}/editar`))
    const estatuto = () => screen.getAllByRole('checkbox', { name: 'Estatuto do clube' })
    await screen.findByRole('checkbox', { name: 'Regimento interno' })
    await fireEvent.press(estatuto()[0]!)
    await fireEvent.press(estatuto()[0]!)

    await fireEvent.changeText(screen.getByLabelText(BUSCA), 'Regimento')
    await waitFor(() => expect(estatuto()).toHaveLength(1))
    await fireEvent.changeText(screen.getByLabelText(BUSCA), 'Falha')

    expect(await screen.findByText('A busca falhou.')).toBeOnTheScreen()
    expect(estatuto()).toHaveLength(1)
  })
})
