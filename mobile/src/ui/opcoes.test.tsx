// A linha de opções do alto leva a escolhida para a vista e diz que há mais ao lado.
import { fireEvent, render, screen } from '@testing-library/react-native'
import { useState } from 'react'
import { ScrollView, StyleSheet } from 'react-native'

import { apiFalsa } from '@/test/apiFalsa'
import { marcaDoClube } from '@/test/marcaFalsa'
import { criarProvedores } from '@/test/provedores'

import { Opcoes } from './index'

const NOMES = ['minhas', 'gestao', 'saidas', 'entradas', 'lancamentos'] as const
const OPCOES = NOMES.map((valor) => ({ valor, rotulo: valor }))
const LARGURA = 100
const COLUNA = 30
const escondida = { includeHiddenElements: true }

let rolar: jest.SpyInstance

beforeEach(() => {
  rolar = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => undefined)
})

afterEach(() => {
  jest.restoreAllMocks()
})

function Linha({ inicial }: { inicial: (typeof NOMES)[number] }) {
  const [escolhida, definirEscolhida] = useState(inicial)
  return <Opcoes opcoes={OPCOES} escolhida={escolhida} aoEscolher={definirEscolhida} prefixo="area" />
}

const layout = (x: number, width: number) => ({ nativeEvent: { layout: { x, y: 0, width, height: 48 } } })

/** Cinco opções de 100 numa linha com 300 de área que rola, entre as duas colunas das setas. */
async function abrir(inicial: (typeof NOMES)[number], largura = 300) {
  const { Provedores } = criarProvedores(apiFalsa({ 'GET /api/v1/marca/': marcaDoClube() }))
  await render(
    <Provedores>
      <Linha inicial={inicial} />
    </Provedores>,
  )
  for (const [indice, nome] of NOMES.entries()) {
    await fireEvent(screen.getByTestId(`area-opcao-${nome}`), 'layout', layout(indice * LARGURA, LARGURA))
  }
  await fireEvent(screen.getByTestId('area-opcoes-linha'), 'layout', layout(0, largura + 2 * COLUNA))
  await fireEvent(screen.getByTestId('area-opcoes'), 'layout', layout(0, largura))
  await fireEvent(screen.getByTestId('area-opcoes'), 'contentSizeChange', NOMES.length * LARGURA, 48)
}

const rolarAte = (x: number) =>
  fireEvent(screen.getByTestId('area-opcoes'), 'scroll', { nativeEvent: { contentOffset: { x, y: 0 } } })
const haAntes = () => screen.queryByTestId('area-opcoes-ha-antes', escondida) !== null
const haDepois = () => screen.queryByTestId('area-opcoes-ha-depois', escondida) !== null

it('ao abrir na última opção, a linha já mostra a escolhida', async () => {
  await abrir('lancamentos')
  // No meio da linha: 400 - (300 - 100) / 2.
  expect(rolar).toHaveBeenLastCalledWith({ x: 300, animated: false })
})

it('na primeira, fica no começo, e escolher outra leva a linha até ela', async () => {
  await abrir('minhas')
  expect(rolar).toHaveBeenLastCalledWith({ x: 0, animated: false })
  await fireEvent.press(screen.getByRole('tab', { name: 'entradas' }))
  expect(rolar).toHaveBeenLastCalledWith({ x: 200, animated: true })
})

it('indica de que lado há mais opções, sem criar uma parada para o leitor de tela', async () => {
  await abrir('minhas')
  expect([haAntes(), haDepois()]).toEqual([false, true])
  await rolarAte(100)
  expect([haAntes(), haDepois()]).toEqual([true, true])
  await rolarAte(200)
  expect([haAntes(), haDepois()]).toEqual([true, false])
  expect(screen.queryByTestId('area-opcoes-ha-antes')).toBeNull()
})

it('quando todas cabem, não indica nada', async () => {
  await abrir('minhas', 600)
  expect([haAntes(), haDepois()]).toEqual([false, false])
})

// Com a letra no máximo, a seta por cima da ponta cobria o nome que estivesse ali.
describe('as setas não cobrem nenhum nome', () => {
  const coluna = (lado: 'antes' | 'depois') => screen.queryByTestId(`area-opcoes-coluna-${lado}`, escondida)
  const larguraDa = (lado: 'antes' | 'depois') => StyleSheet.flatten(coluna(lado)?.props.style)?.width

  it('cada uma tem a própria coluna ao lado da área que rola, e nada fica por cima dela', async () => {
    await abrir('minhas')
    await rolarAte(100)
    const linha = screen.getByTestId('area-opcoes-linha')
    expect(StyleSheet.flatten(linha.props.style).flexDirection).toBe('row')
    for (const lado of ['antes', 'depois'] as const) {
      const seta = screen.getByTestId(`area-opcoes-ha-${lado}`, escondida)
      expect(StyleSheet.flatten(seta.props.style).position).not.toBe('absolute')
      expect(larguraDa(lado)).toBe(COLUNA)
    }
  })

  it('a linha não muda de tamanho ao rolar: a coluna fica, mesmo sem seta', async () => {
    await abrir('minhas')
    for (const x of [0, 100, 200]) {
      await rolarAte(x)
      expect([larguraDa('antes'), larguraDa('depois')]).toEqual([COLUNA, COLUNA])
    }
  })

  it('quando todas cabem, não sobra espaço vazio', async () => {
    await abrir('minhas', 600)
    expect([coluna('antes'), coluna('depois')]).toEqual([null, null])
  })

  it('a linha que cabe justa, sem as colunas, não as ganha', async () => {
    await abrir('minhas', NOMES.length * LARGURA - 2 * COLUNA)
    expect([coluna('antes'), coluna('depois')]).toEqual([null, null])
  })
})
