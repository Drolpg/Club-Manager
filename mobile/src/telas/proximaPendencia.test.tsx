// Depois de decidir, a próxima pendência abre sem passar pela lista. Quem diz qual é, é a fila da API.
import { fireEvent, screen, waitFor } from '@testing-library/react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import {
  abrirDetalhe,
  apiDoDetalhe,
  comando,
  detalhe,
  FILA,
  ID_DA_SOLICITACAO,
  itemDaLista,
  MOTIVOS,
  pedidosDe,
} from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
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

const MOTIVO = { id: '0190a0b0-0000-7000-8000-0000000000e5', texto: 'Dentro do orçamento' }
const SEGUINTE = '0190a0b0-0000-7000-8000-0000000005a2'
const ESTA = itemDaLista({ id: ID_DA_SOLICITACAO, resumo: 'Abrir esta' })

function api(acoes: string[], filaDepois: Responder) {
  let decidida = false
  const falsa = apiDoDetalhe(
    { acoes },
    {
      [MOTIVOS]: () => json(200, [MOTIVO]),
      [FILA]: (pedido) => (decidida ? filaDepois(pedido) : json(200, [ESTA])),
      [`GET /api/v1/aprovacoes/solicitacoes/${SEGUINTE}/`]: () =>
        json(200, detalhe({ id: SEGUINTE, acoes: ['aprovar'] })),
      [`GET /api/v1/aprovacoes/solicitacoes/${SEGUINTE}/historico/`]: () => json(200, []),
      ...Object.fromEntries(
        ['aprovar', 'recusar', 'retirar'].map((acao) => [
          comando(acao),
          () => {
            decidida = true
            return json(200, {})
          },
        ]),
      ),
    },
  )
  return falsa
}

async function executar(rotulo: string, comMotivo = true) {
  await fireEvent.press(await screen.findByRole('button', { name: rotulo }))
  if (comMotivo) await fireEvent.press(await screen.findByRole('radio', { name: MOTIVO.texto }))
  await fireEvent.press(screen.getByTestId('acao-confirmar'))
  await screen.findByText('Pronto: a solicitação foi atualizada.')
}

const proxima = () => screen.queryByRole('button', { name: 'Próxima pendência' })

it.each(['Aprovar', 'Recusar'])('depois de %s, abre a próxima; "Voltar" leva à lista', async (rotulo) => {
  const falsa = api(['aprovar', 'recusar'], () =>
    // A API ainda pode devolver a que acabou de ser decidida: ela não é a próxima.
    json(200, [ESTA, itemDaLista({ id: SEGUINTE })]),
  )
  await abrirDetalhe(falsa)
  await screen.findByTestId('detalhe-da-solicitacao')
  expect(proxima()).toBeNull()

  await executar(rotulo)
  await fireEvent.press(await screen.findByRole('button', { name: 'Próxima pendência' }))

  await waitFor(() => expect(screen).toHavePathname(`/solicitacao/${SEGUINTE}`))
  expect(await screen.findByRole('button', { name: 'Aprovar' })).toBeOnTheScreen()
  expect(proxima()).toBeNull()
  expect(screen.queryByText('Pronto: a solicitação foi atualizada.')).toBeNull()
  await fireEvent.press(screen.getByTestId('solicitacao-voltar'))
  await waitFor(() => expect(screen).toHavePathname('/aprovacoes'))
})

it.each([
  ['sem mais nenhuma', () => json(200, [])],
  ['com a fila que falhou', erroDaApi(500, 'INTERNAL_ERROR')],
])('%s, o botão volta à fila', async (_caso, fila) => {
  await abrirDetalhe(api(['aprovar'], fila))
  await executar('Aprovar')

  await fireEvent.press(await screen.findByRole('button', { name: 'Voltar às pendências' }))

  await waitFor(() => expect(screen).toHavePathname('/aprovacoes'))
  expect(screen.getByRole('tab', { name: 'Pendências', selected: true })).toBeOnTheScreen()
})

it('uma ação que não é decisão não oferece a próxima nem consulta a fila por ela', async () => {
  const falsa = api(['retirar'], () => json(200, [itemDaLista({ id: SEGUINTE })]))
  await abrirDetalhe(falsa)
  await executar('Retirar', false)

  expect(pedidosDe(falsa, comando('retirar'))).toHaveLength(1)
  expect(proxima()).toBeNull()
  expect(screen.queryByRole('button', { name: 'Voltar às pendências' })).toBeNull()
})
