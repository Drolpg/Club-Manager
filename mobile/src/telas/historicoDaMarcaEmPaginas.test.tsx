import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi, json } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { abrirApp } from '@/test/app'
import {
  ACOES_DA_MARCA,
  apiDaMarca,
  HISTORICO_DA_MARCA,
  marcaVigente,
  registroDaMarca,
  SALVAR_MARCA,
} from '@/test/marcaGestaoFalsa'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'
import { idDoUsuario, quantos } from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@/test/redeFalsa').netInfoFalso)

// Todos com a mesma hora, ação e item: só o ID do registro separa um do outro.
const registro = (numero: number) => ({
  ...registroDaMarca({ justificativa: `Mudança ${numero}` }),
  id: idDoUsuario(numero),
})

/** A API de verdade: do mais novo para o mais antigo, a partir de `antes`. */
function historico(total: () => number, limites: string[] = []) {
  return (pedido: Request) => {
    const { searchParams } = new URL(pedido.url)
    const limite = Number(searchParams.get('limite'))
    limites.push(pedido.url.split('?')[1] ?? '')
    const todos = Array.from({ length: total() }, (_, indice) => registro(total() - indice))
    const antes = searchParams.get('antes')
    const inicio = antes ? todos.findIndex(({ id }) => id === antes) + 1 : 0
    return json(200, {
      itens: todos.slice(inicio, inicio + limite),
      tem_mais: todos.length > inicio + limite,
    })
  }
}

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirRede(true)
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => jest.restoreAllMocks())

async function abrirHistorico(api: ReturnType<typeof apiDaMarca>) {
  // Por "Mais", como a pessoa chega: é ele que pergunta as ações da marca.
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  await act(async () => router.push('/mais'))
  await fireEvent.press(await screen.findByRole('button', { name: 'Marca' }))
  await screen.findByDisplayValue('#0A7D32')
  await fireEvent.press(screen.getByRole('button', { name: 'Ver histórico' }))
  return api
}

const numeros = () =>
  screen.queryAllByText(/^Mudança \d+$/).map((texto) => Number(String(texto.props.children).split(' ')[1]))
const deAte = (de: number, ate: number) => Array.from({ length: de - ate + 1 }, (_, i) => de - i)
const botaoDeMais = () => screen.queryByRole('button', { name: 'Carregar mais' })

describe('histórico da marca em páginas (RF-193)', () => {
  it('traz 20 por vez, a partir do último, sem repetir nem perder registro', async () => {
    const pedidos: string[] = []
    const avisos = jest.spyOn(console, 'error').mockImplementation(() => {})
    await abrirHistorico(apiDaMarca({ [HISTORICO_DA_MARCA]: historico(() => 45, pedidos) }))
    await waitFor(() => expect(numeros()).toEqual(deAte(45, 26)))

    await fireEvent.press(botaoDeMais()!)
    await waitFor(() => expect(numeros()).toEqual(deAte(45, 6)))
    await fireEvent.press(botaoDeMais()!)
    await waitFor(() => expect(numeros()).toEqual(deAte(45, 1)))

    expect(botaoDeMais()).toBeNull()
    expect(pedidos).toEqual([
      'limite=20',
      `limite=20&antes=${idDoUsuario(26)}`,
      `limite=20&antes=${idDoUsuario(6)}`,
    ])
    expect(avisos.mock.calls.filter(([texto]) => String(texto).includes('same key'))).toEqual([])
  })

  it('com a API de antes das páginas, mostra a lista inteira e não oferece mais', async () => {
    const semId = Array.from({ length: 25 }, (_, indice) =>
      registroDaMarca({
        justificativa: `Mudança ${25 - indice}`,
        criado_em: `2026-03-05T14:${String(59 - indice)}:00-03:00`,
      }),
    )
    await abrirHistorico(apiDaMarca({ [HISTORICO_DA_MARCA]: () => json(200, semId) }))

    await waitFor(() => expect(numeros()).toEqual(deAte(25, 1)))
    expect(botaoDeMais()).toBeNull()
  })

  it('a página que falha mantém o que já veio e pode ser pedida de novo', async () => {
    const api = await abrirHistorico(apiDaMarca({ [HISTORICO_DA_MARCA]: historico(() => 25) }))
    await waitFor(() => expect(numeros()).toEqual(deAte(25, 6)))
    api.rotas[HISTORICO_DA_MARCA] = erroDaApi(500, 'INTERNAL_ERROR')
    await fireEvent.press(botaoDeMais()!)

    // Um botão só: o da página, e não também o da lista inteira.
    const tentar = await screen.findByRole('button', { name: 'Tentar de novo' })
    expect(numeros()).toEqual(deAte(25, 6))
    api.rotas[HISTORICO_DA_MARCA] = historico(() => 25)
    await fireEvent.press(tentar)
    await waitFor(() => expect(numeros()).toEqual(deAte(25, 1)))
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).toBeNull()
  })

  it('um 403 na página seguinte também reconsulta as ações', async () => {
    const api = await abrirHistorico(apiDaMarca({ [HISTORICO_DA_MARCA]: historico(() => 25) }))
    await waitFor(() => expect(botaoDeMais()).not.toBeNull())
    const acoes = quantos(api, ACOES_DA_MARCA)
    api.rotas[HISTORICO_DA_MARCA] = erroDaApi(403, 'PERMISSION_DENIED', 'da API')
    await fireEvent.press(botaoDeMais()!)

    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(quantos(api, ACOES_DA_MARCA)).toBe(acoes + 1))
  })

  it('sem rede, o botão espera', async () => {
    await abrirHistorico(apiDaMarca({ [HISTORICO_DA_MARCA]: historico(() => 25) }))
    await waitFor(() => expect(botaoDeMais()).toBeEnabled())
    await act(async () => definirRede(false))
    await waitFor(() => expect(botaoDeMais()).toBeDisabled())
  })

  it('depois de salvar, as páginas abertas voltam certas, com o registro novo no alto', async () => {
    let total = 45
    await abrirHistorico(
      apiDaMarca({
        [HISTORICO_DA_MARCA]: historico(() => total),
        [SALVAR_MARCA]: () => {
          total += 1
          return json(200, marcaVigente())
        },
      }),
    )
    await waitFor(() => expect(numeros()).toEqual(deAte(45, 26)))
    await fireEvent.press(botaoDeMais()!)
    await waitFor(() => expect(numeros()).toEqual(deAte(45, 6)))

    await fireEvent.press(screen.getByRole('button', { name: 'Salvar identidade' }))

    await waitFor(() => expect(numeros()).toEqual(deAte(46, 7)))
    await waitFor(() => expect(botaoDeMais()).toBeEnabled())
    await fireEvent.press(botaoDeMais()!)
    await waitFor(() => expect(numeros()).toEqual(deAte(46, 1)))
  })
})
