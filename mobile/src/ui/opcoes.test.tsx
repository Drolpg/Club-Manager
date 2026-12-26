// A linha de opções do alto leva a escolhida para a vista e diz que há mais ao lado.
import { fireEvent, render, screen } from '@testing-library/react-native'
import { useState } from 'react'
import { ScrollView } from 'react-native'

import { apiFalsa } from '@/test/apiFalsa'
import { marcaDoClube } from '@/test/marcaFalsa'
import { criarProvedores } from '@/test/provedores'

import { Opcoes } from './index'

const NOMES = ['minhas', 'gestao', 'saidas', 'entradas', 'lancamentos'] as const
const OPCOES = NOMES.map((valor) => ({ valor, rotulo: valor }))
const LARGURA = 100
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

/** Cinco opções de 100 numa linha de 300. */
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
