import { fireEvent, screen, within } from '@testing-library/react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  acoesDoFeed,
  apiDoFeed,
  DETALHE_DO_COMUNICADO,
  detalheDoComunicado,
  documentoDoComunicado,
  LISTA_DO_FEED,
  PUBLICAR,
} from '@/test/comunicadosFalsos'
import {
  ACOES_DE_COMUNICACAO,
  ataDaLista,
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

const ESTATUTO = documentoDaLista()
const ATA = ataDaLista()

async function abrirFormulario(extras: Record<string, Responder> = {}) {
  const falsa = apiDoFeed(acoesDoFeed('publicar_comunicado', 'ver_documentos'), {
    [LISTA_DE_DOCUMENTOS]: paginaDeDocumentos([ESTATUTO, ATA]),
    [PUBLICAR]: () =>
      json(201, detalheDoComunicado({ documentos: [documentoDoComunicado({ id: ID_DO_DOCUMENTO })] })),
    [DETALHE_DO_COMUNICADO]: () =>
      json(200, detalheDoComunicado({ documentos: [documentoDoComunicado({ id: ID_DO_DOCUMENTO })] })),
    ...extras,
  })
  await abrirApp(falsa)
  await fireEvent.press(await screen.findByRole('button', { name: 'Feed' }))
  await fireEvent.press(await screen.findByTestId('feed-publicar'))
  await screen.findByTestId('publicar-comunicado')
  return falsa
}

function publicados(falsa: Awaited<ReturnType<typeof abrirFormulario>>) {
  return falsa.pedidos.filter((p) => p.rota === PUBLICAR)
}

async function preencher() {
  await fireEvent.changeText(screen.getByLabelText('Título'), 'Reunião de janeiro')
  await fireEvent.changeText(screen.getByLabelText('Texto'), 'Pauta:\n1. Balanço.')
}

describe('publicar comunicado (RF-167, RF-132, RF-133)', () => {
  it('mostra tipo, título, texto e os documentos vigentes marcáveis', async () => {
    await abrirFormulario()

    expect(screen.getByRole('header', { name: 'Publicar comunicado' })).toBeOnTheScreen()
    expect(screen.getByRole('radio', { name: 'Comunicado', checked: true })).toBeOnTheScreen()
    expect(screen.getByRole('radio', { name: 'Pauta', checked: false })).toBeOnTheScreen()
    expect(screen.getByLabelText('Título').props.maxLength).toBe(120)
    expect(screen.getByLabelText('Texto').props.maxLength).toBe(5000)
    expect(screen.getByLabelText('Texto').props.multiline).toBe(true)
    expect(await screen.findByRole('header', { name: 'Documentos da aba' })).toBeOnTheScreen()
    expect(
      await screen.findByRole('checkbox', { name: 'Estatuto do clube', checked: false }),
    ).toBeOnTheScreen()
    expect(
      screen.getByRole('checkbox', { name: 'Ata da reunião de dezembro', checked: false }),
    ).toBeOnTheScreen()
  })

  it('carrega mais documentos pelo cursor, só os vigentes', async () => {
    const falsa = await abrirFormulario({
      [LISTA_DE_DOCUMENTOS]: (pedido) =>
        new URL(pedido.url).searchParams.get('antes')
          ? json(200, { itens: [ATA], tem_mais: false })
          : json(200, { itens: [ESTATUTO], tem_mais: true }),
    })
    await screen.findByRole('checkbox', { name: 'Estatuto do clube' })

    await fireEvent.press(screen.getByRole('button', { name: 'Carregar mais documentos' }))

    expect(await screen.findByRole('checkbox', { name: 'Ata da reunião de dezembro' })).toBeOnTheScreen()
    const pedidos = falsa.pedidos.filter((p) => p.rota === LISTA_DE_DOCUMENTOS)
    expect(pedidos.at(-1)?.parametros.get('antes')).toBe(ID_DO_DOCUMENTO)
    expect(pedidos.at(-1)?.parametros.get('limite')).toBe('20')
    expect(pedidos.at(-1)?.parametros.get('arquivados')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Carregar mais documentos' })).toBeNull()
  })

  it('sem documentos vigentes mostra a mensagem', async () => {
    await abrirFormulario({ [LISTA_DE_DOCUMENTOS]: paginaDeDocumentos([]) })

    expect(await screen.findByText('Nenhum documento vigente na aba.')).toBeOnTheScreen()
  })

  it.each([
    ['nenhum documento', [], []],
    ['um documento', [ESTATUTO.id], [ESTATUTO.id]],
    ['vários documentos', [ESTATUTO.id, ATA.id], [ESTATUTO.id, ATA.id]],
  ])('envia tipo, título, texto e %s marcados', async (_nome, marcados, esperados) => {
    const falsa = await abrirFormulario()
    await screen.findByRole('checkbox', { name: 'Estatuto do clube' })
    await preencher()
    await fireEvent.press(screen.getByRole('radio', { name: 'Pauta' }))
    for (const id of marcados) await fireEvent.press(screen.getByTestId(`comunicado-documento-escolha-${id}`))

    await fireEvent.press(screen.getByTestId('comunicado-publicar'))

    await screen.findByTestId('detalhe-do-comunicado')
    expect(publicados(falsa).map((p) => p.corpo)).toEqual([
      {
        tipo: 'PAUTA',
        titulo: 'Reunião de janeiro',
        texto: 'Pauta:\n1. Balanço.',
        documentos_ids: esperados,
      },
    ])
  })

  it('marcar de novo desmarca o documento', async () => {
    const falsa = await abrirFormulario()
    await screen.findByRole('checkbox', { name: 'Estatuto do clube' })
    await preencher()
    await fireEvent.press(screen.getByTestId(`comunicado-documento-escolha-${ESTATUTO.id}`))
    expect(screen.getByRole('checkbox', { name: 'Estatuto do clube', checked: true })).toBeOnTheScreen()
    await fireEvent.press(screen.getByTestId(`comunicado-documento-escolha-${ESTATUTO.id}`))
    expect(screen.getByRole('checkbox', { name: 'Estatuto do clube', checked: false })).toBeOnTheScreen()

    await fireEvent.press(screen.getByTestId('comunicado-publicar'))

    await screen.findByTestId('detalhe-do-comunicado')
    expect(publicados(falsa)[0]?.corpo).toMatchObject({ tipo: 'COMUNICADO', documentos_ids: [] })
  })

  it('com sucesso troca pelo detalhe criado e consulta o feed', async () => {
    const falsa = await abrirFormulario()
    await screen.findByRole('checkbox', { name: 'Estatuto do clube' })
    await preencher()
    await fireEvent.press(screen.getByTestId(`comunicado-documento-escolha-${ESTATUTO.id}`))

    await fireEvent.press(screen.getByTestId('comunicado-publicar'))

    expect(await screen.findByRole('header', { name: 'Assembleia de dezembro' })).toBeOnTheScreen()
    expect(
      within(screen.getByTestId('detalhe-do-comunicado')).getByTestId(
        `comunicado-documento-${ID_DO_DOCUMENTO}`,
      ),
    ).toBeOnTheScreen()
    expect(screen.queryByTestId('publicar-comunicado')).toBeNull()
    await screen.findByTestId('comunicado-voltar')
    expect(falsa.pedidos.filter((p) => p.rota === LISTA_DO_FEED).length).toBeGreaterThanOrEqual(2)

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByTestId('feed-lista')).toBeOnTheScreen()
  })

  it('os erros da API aparecem abaixo dos campos', async () => {
    await abrirFormulario({
      [PUBLICAR]: erroDaApi(400, 'VALIDATION_ERROR', 'Os dados enviados são inválidos.', {
        tipo: ['Tipo inválido.'],
        titulo: ['Informe o título.'],
        texto: ['Informe o texto.'],
        documentos_ids: ['Há documento que não existe.'],
      }),
    })
    await screen.findByRole('checkbox', { name: 'Estatuto do clube' })

    await fireEvent.press(screen.getByTestId('comunicado-publicar'))

    expect(await screen.findByText('Tipo inválido.')).toBeOnTheScreen()
    expect(screen.getByText('Informe o título.')).toBeOnTheScreen()
    expect(screen.getByText('Informe o texto.')).toBeOnTheScreen()
    expect(screen.getByText('Há documento que não existe.')).toBeOnTheScreen()
    expect(screen.getByTestId('publicar-comunicado')).toBeOnTheScreen()
  })

  it('403 mostra o texto e reconsulta as ações gerais', async () => {
    const falsa = await abrirFormulario({ [PUBLICAR]: erroDaApi(403, 'PERMISSION_DENIED') })
    await screen.findByRole('checkbox', { name: 'Estatuto do clube' })
    await preencher()
    const antes = falsa.pedidos.filter((p) => p.rota === ACOES_DE_COMUNICACAO).length

    await fireEvent.press(screen.getByTestId('comunicado-publicar'))

    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await screen.findByTestId('publicar-comunicado')
    expect(falsa.pedidos.filter((p) => p.rota === ACOES_DE_COMUNICACAO).length).toBeGreaterThan(antes)
  })
})
