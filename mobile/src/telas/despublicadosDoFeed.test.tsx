import { fireEvent, screen, within } from '@testing-library/react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  acoesDoFeed,
  apiDoFeed,
  comunicadoDaLista,
  DESPUBLICADOS,
  DETALHE_DO_COMUNICADO,
  detalheDoComunicado,
  ID_DO_COMUNICADO,
} from '@/test/comunicadosFalsos'
import { ACOES_DE_COMUNICACAO } from '@/test/documentosFalsos'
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

function despublicado(parcial: Parameters<typeof comunicadoDaLista>[0] = {}) {
  return comunicadoDaLista({
    situacao: 'DESPUBLICADO',
    despublicado: {
      em: '2026-12-11T09:00:00-03:00',
      por: { id: 'u-9', nome: 'Gabriela Gerente' },
      motivo: 'Data errada no aviso.',
    },
    total_de_comentarios: 3,
    ...parcial,
  })
}

async function abrirDespublicados(extras: Parameters<typeof apiDoFeed>[1] = {}) {
  const falsa = apiDoFeed(acoesDoFeed('ver_despublicados'), extras)
  await abrirApp(falsa)
  await fireEvent.press(await screen.findByRole('button', { name: 'Feed' }))
  await fireEvent.press(await screen.findByTestId('feed-despublicados'))
  await screen.findByRole('header', { name: 'Despublicados' })
  return falsa
}

describe('despublicados (RF-167, RF-137, RN-014)', () => {
  it('lista com o motivo de cada um e carrega mais', async () => {
    const falsa = await abrirDespublicados({
      [DESPUBLICADOS]: (pedido) =>
        new URL(pedido.url).searchParams.get('antes')
          ? json(200, { itens: [despublicado({ id: 'com-2', titulo: 'Outro aviso' })], tem_mais: false })
          : json(200, { itens: [despublicado()], tem_mais: true }),
    })

    await screen.findByText('Assembleia de dezembro')
    const lista = within(screen.getByTestId('despublicados-lista'))
    expect(lista.getByText('Assembleia de dezembro')).toBeOnTheScreen()
    expect(lista.getByText('Despublicado por Gabriela Gerente: Data errada no aviso.')).toBeOnTheScreen()
    expect(lista.queryByText(/^Ciente/)).toBeNull()
    expect(lista.queryByText('3 comentários')).toBeNull()

    await fireEvent.press(screen.getByRole('button', { name: 'Carregar mais' }))

    expect(await screen.findByText('Outro aviso')).toBeOnTheScreen()
    const pedidos = falsa.pedidos.filter((p) => p.rota === DESPUBLICADOS)
    expect(pedidos[0]?.parametros.get('limite')).toBe('20')
    expect(pedidos[1]?.parametros.get('antes')).toBe(ID_DO_COMUNICADO)
    expect(screen.queryByRole('button', { name: 'Carregar mais' })).toBeNull()
  })

  it('sem itens mostra a mensagem', async () => {
    await abrirDespublicados()

    expect(await screen.findByText('Nenhum comunicado despublicado.')).toBeOnTheScreen()
  })

  it('o toque abre o detalhe com Republicar pelo acoes', async () => {
    await abrirDespublicados({
      [DESPUBLICADOS]: () => json(200, { itens: [despublicado()], tem_mais: false }),
      [DETALHE_DO_COMUNICADO]: () =>
        json(200, detalheDoComunicado({ situacao: 'DESPUBLICADO', acoes: ['republicar'] })),
    })

    await fireEvent.press(await screen.findByTestId(`comunicado-${ID_DO_COMUNICADO}`))

    expect(await screen.findByRole('button', { name: 'Republicar' })).toBeOnTheScreen()
  })

  it('um 403 reconsulta as ações gerais', async () => {
    const falsa = apiDoFeed(acoesDoFeed('ver_despublicados'), {
      [DESPUBLICADOS]: erroDaApi(403, 'PERMISSION_DENIED'),
    })
    await abrirApp(falsa)
    await fireEvent.press(await screen.findByRole('button', { name: 'Feed' }))
    const antes = falsa.pedidos.filter((p) => p.rota === ACOES_DE_COMUNICACAO).length
    await fireEvent.press(await screen.findByTestId('feed-despublicados'))

    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    expect(falsa.pedidos.filter((p) => p.rota === ACOES_DE_COMUNICACAO).length).toBeGreaterThan(antes)
  })
})
