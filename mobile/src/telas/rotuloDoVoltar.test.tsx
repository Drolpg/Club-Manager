// O link de volta da solicitação diz para onde ele leva de fato.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'

import { json } from '@/test/apiFalsa'
import {
  apiDoDetalhe,
  comando,
  detalhe,
  FILA,
  ID_DA_SOLICITACAO,
  itemDaLista,
  MOTIVOS,
} from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const MOTIVO = { id: '0190c000-0000-7000-8000-0000000000e1', texto: 'Dentro do orçamento' }
const SEGUINTE = '0190c000-0000-7000-8000-0000000000f2'
const CAMINHO = `/solicitacao/${ID_DA_SOLICITACAO}`

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrir(initialUrl = '/') {
  const falsa = apiDoDetalhe(
    { acoes: ['aprovar'] },
    {
      [MOTIVOS]: () => json(200, [MOTIVO]),
      [FILA]: () => json(200, [itemDaLista({ id: SEGUINTE })]),
      [comando('aprovar')]: () => json(200, {}),
      [`GET /api/v1/aprovacoes/solicitacoes/${SEGUINTE}/`]: () =>
        json(200, detalhe({ id: SEGUINTE, acoes: ['aprovar'] })),
      [`GET /api/v1/aprovacoes/solicitacoes/${SEGUINTE}/historico/`]: () => json(200, []),
    },
  )
  jest.spyOn(globalThis, 'fetch').mockImplementation((entrada) => falsa.fetch(entrada as Request))
  await renderRouter('./src/app', { initialUrl })
}

const em = (caminho: string) => waitFor(() => expect(screen).toHavePathname(caminho))
const voltarPara = async (nome: string) =>
  fireEvent.press(await screen.findByRole('button', { name: `Voltar para ${nome}` }))

it('aberta por link com o app fechado, diz Início e leva ao Início', async () => {
  await abrir(CAMINHO)
  await screen.findByTestId('detalhe-da-solicitacao')
  await voltarPara('Início')
  await em('/')
})

it('aberta a partir do Início, também, e a próxima pendência não muda isso', async () => {
  await abrir()
  await screen.findByText(/^Olá/)
  await act(async () => router.push({ pathname: '/solicitacao/[id]', params: { id: ID_DA_SOLICITACAO } }))
  await fireEvent.press(await screen.findByRole('button', { name: 'Aprovar' }))
  await fireEvent.press(await screen.findByRole('radio', { name: MOTIVO.texto }))
  await fireEvent.press(screen.getByTestId('acao-confirmar'))
  await fireEvent.press(await screen.findByRole('button', { name: 'Próxima pendência' }))
  await em(`/solicitacao/${SEGUINTE}`)

  expect(screen.queryByRole('button', { name: 'Voltar para Aprovações' })).toBeNull()
  await voltarPara('Início')
  await em('/')
})

it('aberta da lista de Aprovações, diz Aprovações', async () => {
  await abrir()
  await fireEvent.press(await screen.findByRole('tab', { name: 'Aprovações' }))
  await em('/aprovacoes')
  await act(async () => router.push({ pathname: '/solicitacao/[id]', params: { id: ID_DA_SOLICITACAO } }))
  await voltarPara('Aprovações')
  await em('/aprovacoes')
})

it('aberta de outra tela, diz só "Voltar"', async () => {
  await abrir()
  await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
  await em('/financeiro')
  await act(async () => router.push({ pathname: '/solicitacao/[id]', params: { id: ID_DA_SOLICITACAO } }))
  await fireEvent.press(await screen.findByRole('button', { name: 'Voltar' }))
  await em('/financeiro')
})
