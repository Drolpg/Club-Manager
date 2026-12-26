// Com as abas, uma tela continua viva fora da vista. O leitor de tela só fala da que a pessoa está vendo; o que
// mudou na outra é dito quando ela volta (RNF-21).
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { AccessibilityInfo } from 'react-native'

import { json } from '@/test/apiFalsa'
import {
  abrirAprovacoes,
  abrirDetalhe,
  apiDasAprovacoes,
  apiDoDetalhe,
  detalhe,
  DETALHE,
  itemDaLista,
} from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const NAO_VALE_MAIS =
  'Este pedido mudou depois que você o abriu, e esta ação não vale mais. Veja a situação atual.'

let anunciar: jest.SpyInstance

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
  anunciar = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockClear()
})

afterEach(() => {
  jest.restoreAllMocks()
})

const tocarNaAba = (nome: string) => fireEvent.press(screen.getByRole('tab', { name: nome }))
const escoar = () => act(async () => void (await jest.advanceTimersByTimeAsync(500)))
const ditos = () => anunciar.mock.calls.map(([texto]) => texto as string)

/** Uma resposta que só chega quando o teste manda. */
function respostaPresa() {
  let soltar: (resposta: Response) => void = () => undefined
  const promessa = new Promise<Response>((resolver) => (soltar = resolver))
  return { responder: () => promessa, soltar: (resposta: Response) => act(async () => soltar(resposta)) }
}

it('o resultado da busca que chega com a pessoa em outra aba só é dito quando ela volta', async () => {
  const LISTA = 'GET /api/v1/aprovacoes/solicitacoes/'
  const pagina = (quantos: number) =>
    json(200, {
      itens: Array.from({ length: quantos }, (_, posicao) =>
        itemDaLista({ id: `0190f000-0000-7000-8000-0000000000e${posicao}`, resumo: `Bola ${posicao}` }),
      ),
      tem_mais: false,
    })
  const falsa = apiDasAprovacoes({ [LISTA]: () => pagina(2) })
  await abrirAprovacoes(falsa)
  await fireEvent.press(await screen.findByRole('tab', { name: 'Todas' }))
  await fireEvent.changeText(await screen.findByLabelText('Buscar por resumo'), 'Bola')
  await waitFor(() => expect(ditos()).toEqual(['2 resultados para “Bola”.']))

  const recarga = respostaPresa()
  falsa.rotas[LISTA] = recarga.responder
  const lista = screen.getAllByTestId(/./).find((no) => no.props.refreshControl)
  await act(async () => lista?.props.refreshControl.props.onRefresh())
  await tocarNaAba('Início')
  await recarga.soltar(pagina(1))
  await escoar()
  expect(ditos()).toEqual(['2 resultados para “Bola”.'])

  await tocarNaAba('Aprovações')
  await waitFor(() =>
    expect(ditos()).toEqual(['2 resultados para “Bola”.', '1 resultado para “Bola”.']),
  )
  // Ir e voltar sem mudança não repete.
  await tocarNaAba('Início')
  await tocarNaAba('Aprovações')
  await escoar()
  expect(ditos()).toHaveLength(2)
})

it('a ação que deixa de valer com a pessoa em outra aba só é dita quando ela volta, uma vez', async () => {
  const falsa = apiDoDetalhe({ acoes: ['aprovar', 'recusar'] }, {})
  await abrirDetalhe(falsa)
  await fireEvent.press(await screen.findByRole('button', { name: 'Aprovar' }))
  const recarga = respostaPresa()
  falsa.rotas[DETALHE] = recarga.responder
  const rolagem = screen.getAllByTestId(/./).find((no) => no.props.refreshControl)
  await act(async () => rolagem?.props.refreshControl.props.onRefresh())
  await tocarNaAba('Início')
  await recarga.soltar(json(200, detalhe({ situacao: 'CANCELADA', acoes: [] })))
  await escoar()
  const avisos = () => ditos().filter((texto) => texto === NAO_VALE_MAIS)
  expect(avisos()).toHaveLength(0)

  await tocarNaAba('Aprovações')
  await screen.findByText(NAO_VALE_MAIS)
  expect(avisos()).toHaveLength(1)
  await tocarNaAba('Início')
  await tocarNaAba('Aprovações')
  await escoar()
  expect(avisos()).toHaveLength(1)
})
