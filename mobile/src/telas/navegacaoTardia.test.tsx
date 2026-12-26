// A tela segue viva enquanto a pessoa está em outra aba. O que termina depois (um envio, uma leitura, a perda
// de um acesso) não a arranca de onde ela está: espera a volta dela.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { caixaFalsa, notificacao } from '@/test/caixaFalsa'
import {
  ACOES_DE_COMUNICACAO,
  acoesDoFeed,
  apiDoFeed,
  comunicadoDaLista,
  DETALHE_DO_COMUNICADO,
  detalheDoComunicado,
  ID_DO_COMUNICADO,
  LISTA_DO_FEED,
  PUBLICAR,
} from '@/test/comunicadosFalsos'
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

const DETALHE = `/comunicado/${ID_DO_COMUNICADO}`
const tocarNaAba = (nome: string | RegExp) => fireEvent.press(screen.getByRole('tab', { name: nome }))
const em = (caminho: string) => waitFor(() => expect(screen).toHavePathname(caminho))

/** Uma resposta que só chega quando o teste manda. */
function respostaPresa() {
  let soltar: (resposta: Response) => void = () => undefined
  const promessa = new Promise<Response>((resolver) => (soltar = resolver))
  return { responder: () => promessa, soltar: (resposta: Response) => act(async () => soltar(resposta)) }
}

const escoar = () =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(500)
  })

async function publicarSemResposta() {
  const envio = respostaPresa()
  await abrirApp(
    apiDoFeed(acoesDoFeed('publicar_comunicado'), {
      [PUBLICAR]: envio.responder,
      [DETALHE_DO_COMUNICADO]: () => json(200, detalheDoComunicado()),
    }),
  )
  await fireEvent.press(await screen.findByRole('button', { name: 'Feed' }))
  await fireEvent.press(await screen.findByTestId('feed-publicar'))
  await fireEvent.changeText(await screen.findByLabelText('Título'), 'Reunião de janeiro')
  await fireEvent.changeText(screen.getByLabelText('Texto'), 'Pauta.')
  await fireEvent.press(screen.getByTestId('comunicado-publicar'))
  return envio
}

describe('envio que termina com a pessoa em outra aba', () => {
  it('não a tira de lá, e o criado aparece quando ela volta', async () => {
    const envio = await publicarSemResposta()
    await tocarNaAba('Financeiro')
    await em('/financeiro')

    await envio.soltar(json(201, detalheDoComunicado()))
    await escoar()

    expect(screen).toHavePathname('/financeiro')
    await tocarNaAba('Início')
    await em(DETALHE)
    expect(await screen.findByTestId('detalhe-do-comunicado')).toBeOnTheScreen()
    expect(screen.queryByTestId('publicar-comunicado', { includeHiddenElements: true })).toBeNull()
  })

  it('depois de sair do formulário, também não a leva ao criado', async () => {
    const envio = await publicarSemResposta()
    await fireEvent.press(screen.getByTestId('comunicado-novo-voltar'))
    await em('/feed')

    await envio.soltar(json(201, detalheDoComunicado()))
    await escoar()

    expect(screen).toHavePathname('/feed')
  })

  it('sem trocar de aba, o criado toma o lugar do formulário', async () => {
    const envio = await publicarSemResposta()

    await envio.soltar(json(201, detalheDoComunicado()))

    await em(DETALHE)
  })
})

it('a área que perde o acesso com a pessoa em outra aba só fecha quando ela volta', async () => {
  let acoes = ['ver_feed']
  const recarga = respostaPresa()
  let recarregando = false
  await abrirApp(
    apiDoFeed([], {
      [ACOES_DE_COMUNICACAO]: () => json(200, { acoes }),
      [LISTA_DO_FEED]: () =>
        recarregando
          ? recarga.responder()
          : json(200, { fixados: [], itens: [comunicadoDaLista()], tem_mais: false }),
    }),
  )
  await fireEvent.press(await screen.findByRole('button', { name: 'Feed' }))
  await screen.findByText('Assembleia de dezembro')
  recarregando = true
  await act(async () => screen.getByTestId('feed-lista').props.refreshControl.props.onRefresh())
  await tocarNaAba('Financeiro')
  await em('/financeiro')

  acoes = []
  await recarga.soltar(erroDaApi(403, 'PERMISSION_DENIED')())
  await escoar()

  expect(screen).toHavePathname('/financeiro')
  await tocarNaAba('Início')
  await em('/')
  expect(screen.queryByTestId('feed-lista', { includeHiddenElements: true })).toBeNull()
})

it('a notificação lida com a pessoa em outra aba só abre o item quando ela volta', async () => {
  const aviso = notificacao({ titulo: 'Comunicado', item_tipo: 'comunicado', item_id: ID_DO_COMUNICADO })
  const leitura = respostaPresa()
  await abrirApp(
    apiDoFeed(['ver_feed'], {
      ...caixaFalsa([aviso]).rotas,
      [`POST /api/v1/notificacoes/${aviso.id}/ler/`]: leitura.responder,
      [DETALHE_DO_COMUNICADO]: () => json(200, detalheDoComunicado()),
    }),
  )
  await screen.findByText(/^Olá/)
  await tocarNaAba(/^Avisos/)
  await fireEvent.press(await screen.findByRole('button', { name: /Comunicado/ }))
  await tocarNaAba('Financeiro')
  await em('/financeiro')

  await leitura.soltar(json(200, aviso))
  await escoar()

  expect(screen).toHavePathname('/financeiro')
  await tocarNaAba(/^Avisos/)
  await em(DETALHE)
  await fireEvent.press(screen.getByTestId('comunicado-voltar'))
  await em('/notificacoes')
})
