// As setas ao lado das opções rolam a linha, sem escolher nada e sem mais uma parada para o leitor de tela.
import { fireEvent, render, screen } from '@testing-library/react-native'
import { ScrollView, StyleSheet } from 'react-native'

import { apiFalsa } from '@/test/apiFalsa'
import { marcaDoClube } from '@/test/marcaFalsa'
import { criarProvedores } from '@/test/provedores'

import { Opcoes } from './index'

jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)

const NOMES = ['minhas', 'gestao', 'saidas', 'entradas', 'lancamentos']
const OPCAO = 100
const COLUNA = 30
const escondida = { includeHiddenElements: true }
const aoEscolher = jest.fn()

let rolar: jest.SpyInstance

beforeEach(() => {
  aoEscolher.mockClear()
  rolar = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => undefined)
})

afterEach(() => {
  jest.restoreAllMocks()
})

const layout = (x: number, width: number) => ({ nativeEvent: { layout: { x, y: 0, width, height: 48 } } })
const seta = (lado: 'antes' | 'depois') => screen.getByTestId(`area-opcoes-ha-${lado}`, escondida)
const rolarAte = (x: number) =>
  fireEvent(screen.getByTestId('area-opcoes'), 'scroll', { nativeEvent: { contentOffset: { x, y: 0 } } })

/** Cinco opções de 100 numa área que rola com a largura dada, entre as duas colunas das setas. */
async function abrir(largura: number) {
  const { Provedores } = criarProvedores(apiFalsa({ 'GET /api/v1/marca/': marcaDoClube() }))
  await render(
    <Provedores>
      <Opcoes
        opcoes={NOMES.map((valor) => ({ valor, rotulo: valor }))}
        escolhida="minhas"
        aoEscolher={aoEscolher}
        prefixo="area"
      />
    </Provedores>,
  )
  for (const [indice, nome] of NOMES.entries()) {
    await fireEvent(screen.getByTestId(`area-opcao-${nome}`), 'layout', layout(indice * OPCAO, OPCAO))
  }
  await fireEvent(screen.getByTestId('area-opcoes-linha'), 'layout', layout(0, largura + 2 * COLUNA))
  await fireEvent(screen.getByTestId('area-opcoes'), 'layout', layout(0, largura))
  await fireEvent(screen.getByTestId('area-opcoes'), 'contentSizeChange', NOMES.length * OPCAO, 48)
}

it('a da direita traz para o começo a primeira opção que não cabia inteira', async () => {
  await abrir(250)
  await fireEvent.press(seta('depois'))
  expect(rolar).toHaveBeenLastCalledWith({ x: 200, animated: true })
})

it('a da esquerda traz para o fim a última opção que não cabia inteira', async () => {
  await abrir(250)
  await rolarAte(230)
  await fireEvent.press(seta('antes'))
  expect(rolar).toHaveBeenLastCalledWith({ x: 50, animated: true })
})

it('nenhuma passa do fim nem do começo, e a escolhida não muda', async () => {
  await abrir(300)
  await fireEvent.press(seta('depois'))
  expect(rolar).toHaveBeenLastCalledWith({ x: 200, animated: true })
  await rolarAte(200)
  await fireEvent.press(seta('antes'))
  expect(rolar).toHaveBeenLastCalledWith({ x: 0, animated: true })
  expect(aoEscolher).not.toHaveBeenCalled()
})

it('uma opção mais larga que a área não prende a linha', async () => {
  await abrir(60)
  await rolarAte(100)
  await fireEvent.press(seta('depois'))
  expect(rolar).toHaveBeenLastCalledWith({ x: 160, animated: true })
  await rolarAte(140)
  await fireEvent.press(seta('antes'))
  expect(rolar).toHaveBeenLastCalledWith({ x: 80, animated: true })
})

it('a área de toque tem 44 de largura e a altura da linha, e não cobre os nomes', async () => {
  await abrir(300)
  await rolarAte(100)
  for (const [lado, dentro] of [
    ['antes', 'right'],
    ['depois', 'left'],
  ] as const) {
    const area = StyleSheet.flatten(screen.getByTestId(`area-opcoes-toque-${lado}`, escondida).props.style)
    expect(area).toMatchObject({ position: 'absolute', top: 0, bottom: 0, width: 44, [dentro]: 0 })
  }
})

it('o leitor de tela não ganha um botão a mais', async () => {
  await abrir(300)
  await rolarAte(100)
  expect(screen.queryAllByRole('button', escondida)).toHaveLength(0)
  expect(screen.queryByTestId('area-opcoes-toque-depois')).toBeNull()
  expect(screen.getAllByRole('tab')).toHaveLength(NOMES.length)
})
