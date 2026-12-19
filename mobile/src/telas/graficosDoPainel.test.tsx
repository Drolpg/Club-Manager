import { fireEvent, render, screen } from '@testing-library/react-native'

import { BarraRepartida } from '@/painel/BarraRepartida'
import { apiFalsa } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { apiDoPainel, doDia, doMes, painelCompleto, painelPorMes } from '@/test/painelFalso'
import { criarProvedores } from '@/test/provedores'

jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
})

afterEach(() => {
  jest.restoreAllMocks()
})

const ESCONDIDOS = { includeHiddenElements: true }

async function desenhar(primeira: number, segunda: number) {
  const { Provedores } = criarProvedores(apiFalsa())
  await render(
    <BarraRepartida
      testID="grafico"
      series={[
        { nome: 'Entradas', cor: 'ok', parte: primeira },
        { nome: 'Saídas', cor: 'erro', parte: segunda },
      ]}
    />,
    { wrapper: Provedores },
  )
}

const parte = (indice: number) => screen.getByTestId(`grafico-parte-${indice}`, ESCONDIDOS)

describe('barra repartida do painel (RF-168, RNF-21)', () => {
  it('a largura de cada parte é o que a API mandou, uma depois da outra', async () => {
    await desenhar(790, 210)

    expect(parte(0).props).toMatchObject({ x: 0, width: 790 })
    expect(parte(1).props).toMatchObject({ x: 790, width: 210 })
  })

  it('uma série inteira deixa a outra com tamanho zero, e as duas na legenda', async () => {
    await desenhar(1000, 0)

    expect(parte(0).props).toMatchObject({ width: 1000 })
    expect(parte(1).props).toMatchObject({ width: 0 })
    expect(screen.getByText('Entradas')).toBeOnTheScreen()
    expect(screen.getByText('Saídas')).toBeOnTheScreen()
  })

  it('o desenho fica fora da leitura e a legenda é texto, sem porcentagem', async () => {
    await desenhar(600, 400)

    expect(screen.queryByTestId('grafico')).toBeNull()
    expect(screen.getByTestId('grafico', ESCONDIDOS).props).toMatchObject({
      accessibilityElementsHidden: true,
      importantForAccessibility: 'no-hide-descendants',
    })
    expect(screen.getByText('Entradas')).toBeOnTheScreen()
    expect(screen.queryByText(/%|600|400/)).toBeNull()
  })
})

describe('os dois gráficos na tela (RF-168)', () => {
  const largura = (id: string) => screen.getByTestId(id, ESCONDIDOS).props.width
  const desenho = (id: string) => screen.queryByTestId(id, ESCONDIDOS)

  beforeEach(() => guardado.set('cm.token', 'cma_guardado'))

  it('desenha o do mês e o do saldo com as partes da API, e os redesenha ao trocar o mês', async () => {
    const meses = painelPorMes(painelCompleto(), {
      '2026-11': painelCompleto({
        mes: '2026-11',
        do_mes: doMes({ proporcao: { entradas: 1000, saidas: 0 } }),
      }),
    })
    await abrirApp(apiDoPainel(meses.responder))

    expect(await screen.findByText('Entradas e saídas do mês')).toBeOnTheScreen()
    expect(screen.getByText('Composição do saldo')).toBeOnTheScreen()
    expect([largura('grafico-do-mes-parte-0'), largura('grafico-do-mes-parte-1')]).toEqual([790, 210])
    expect([largura('grafico-do-saldo-parte-0'), largura('grafico-do-saldo-parte-1')]).toEqual([
      837, 163,
    ])

    await fireEvent.press(screen.getByRole('button', { name: 'Mês anterior' }))
    await screen.findByRole('header', { name: 'Novembro de 2026' })
    expect([largura('grafico-do-mes-parte-0'), largura('grafico-do-mes-parte-1')]).toEqual([1000, 0])
  })

  it('sem proporção, não há gráfico, e os números continuam', async () => {
    const painel = painelCompleto({
      do_mes: doMes({ proporcao: null }),
      hoje: doDia({ proporcao: null }),
    })
    await abrirApp(apiDoPainel(painel))

    expect(await screen.findByText('R$ 450,50')).toBeOnTheScreen()
    expect(screen.getByText('R$ 360,50')).toBeOnTheScreen()
    expect(desenho('grafico-do-mes')).toBeNull()
    expect(desenho('grafico-do-saldo')).toBeNull()
    expect(screen.queryByText('Entradas e saídas do mês')).toBeNull()
    expect(screen.queryByText('Composição do saldo')).toBeNull()
  })
})
