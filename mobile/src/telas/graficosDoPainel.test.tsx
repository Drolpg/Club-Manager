import { render, screen } from '@testing-library/react-native'

import { BarraRepartida } from '@/painel/BarraRepartida'
import { apiFalsa } from '@/test/apiFalsa'
import { criarProvedores } from '@/test/provedores'

jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)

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
