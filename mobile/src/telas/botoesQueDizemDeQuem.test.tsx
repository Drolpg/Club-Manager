// Os botões que se repetem numa lista dizem ao leitor de tela de qual item são, depois do nome.
import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { router, type Href } from 'expo-router'

import { json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { recorrenciaFalsa, rotasDeEntradas, suspensaoFalsa } from '@/test/entradasERecorrenciasFalso'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { abrirPermissoes, apiDasConcessoes, concessao, CONCESSOES } from '@/test/permissoesFalsas'
import { abrirConvites, apiDaAdministracao, convite, CONVITES, listaDeConvites } from '@/test/usuariosFalsos'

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

/** O nome de cada botão de um item e o que o leitor diz depois dele. */
const lidos = async (testID: string) =>
  within(await screen.findByTestId(testID))
    .getAllByRole('button')
    .map(({ props }) => [props.accessibilityLabel, props.accessibilityValue?.text])

async function abrirFinanceiro(opcao: string, rotas: Record<string, Responder>) {
  await abrirApp(
    apiFinanceiroFalsa(
      rotasBaseFinanceiro({
        ...rotasDeEntradas(),
        'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: ['ver_recorrencias', 'ver_suspensoes'] }),
        ...rotas,
      }),
    ),
  )
  await screen.findByText(/^Olá/)
  await act(async () => router.push(`/financeiro?opcao=${opcao}` as Href))
}

it('"Revogar" diz a permissão e a quem foi concedida', async () => {
  await abrirPermissoes(apiDasConcessoes({ [CONCESSOES]: () => json(200, [concessao(1)]) }))
  expect(await lidos(`concessao-${concessao(1).id}`)).toEqual([
    ['Revogar', 'Gerenciar a marca, Cargo: Tesoureiro'],
  ])
})

it('os botões de um convite dizem quem o gerou e quando', async () => {
  await abrirConvites(
    apiDaAdministracao(['gerenciar_convites'], { [CONVITES]: listaDeConvites(convite(1)) }),
  )
  const qual = 'Gerado por Carla Admin, Gerado em 10/12/2026 14:05'
  expect(await lidos(`convite-${convite(1).id}`)).toEqual([
    ['Regenerar', qual],
    ['Revogar', qual],
    ['Ver histórico', qual],
  ])
})

it('os da recorrência dizem a descrição e a pessoa, também na confirmação', async () => {
  const item = recorrenciaFalsa({ acoes: ['editar', 'desativar'] })
  await abrirFinanceiro('recorrencias', { 'GET /api/v1/financeiro/recorrencias/': () => json(200, [item]) })
  const qual = `${item.descricao}, ${item.devedor.nome}`
  expect(await lidos(`recorrencia-${item.id}`)).toEqual([
    ['Editar', qual],
    ['Desativar', qual],
    ['Histórico', qual],
  ])
  await fireEvent.press(screen.getByRole('button', { name: 'Desativar' }))
  expect(await lidos(`recorrencia-${item.id}`)).toEqual([
    ['Editar', qual],
    ['Histórico', qual],
    ['Confirmar', qual],
    ['Fechar', qual],
  ])
})

it('os da suspensão dizem a pessoa e o período', async () => {
  const item = suspensaoFalsa({ acoes: ['encerrar'] })
  await abrirFinanceiro('suspensoes', { 'GET /api/v1/financeiro/suspensoes/': () => json(200, [item]) })
  const qual = `${item.diretor.nome}, A partir de 01/12/2026`
  expect(await lidos(`suspensao-${item.id}`)).toEqual([
    ['Encerrar', qual],
    ['Histórico', qual],
  ])
})
