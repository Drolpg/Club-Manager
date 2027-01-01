// Deslizar de lado sobre uma linha não a abre; tocar, mesmo com o dedo tremendo um pouco, abre.
import { fireEvent, render, screen } from '@testing-library/react-native'
import { router } from 'expo-router'

import { ItemDaLista } from '@/aprovacoes/ItemDaLista'
import { apiFalsa } from '@/test/apiFalsa'
import { itemDaLista } from '@/test/aprovacoesFalsas'
import { marcaDoClube } from '@/test/marcaFalsa'
import { criarProvedores } from '@/test/provedores'

import { CartaoTocavel, LinhaDeItem, LinhaDeRegistro, Texto } from './index'

jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)

const aoTocar = jest.fn()

beforeEach(() => {
  aoTocar.mockClear()
  jest.spyOn(router, 'push').mockImplementation(aoTocar)
})

afterEach(() => {
  jest.restoreAllMocks()
})

const PEDIDO = { ...itemDaLista(), setor_nome: null, parada: false }
const LINHAS: [string, React.JSX.Element][] = [
  [
    'a linha de uma lista',
    <LinhaDeRegistro key="1" id="1" primeira ultima titulo="Item" rotulo="Item" aoTocar={aoTocar} />,
  ],
  ['a linha de um cartão', <LinhaDeItem key="2" icone="document-outline" titulo="Item" aoTocar={aoTocar} />],
  [
    'o cartão que abre',
    <CartaoTocavel key="3" rotulo="Item" aoTocar={aoTocar}>
      <Texto>Item</Texto>
    </CartaoTocavel>,
  ],
  ['o cartão de Aprovações', <ItemDaLista key="4" item={PEDIDO} />],
]

// A linha ocupa a largura da tela: o dedo que anda de lado continua dentro dela.
const naLinha = {
  measure: (medida: (...lados: number[]) => void) => medida(0, 0, 360, 80, 0, 160),
}

const evento = (pageX: number, pageY: number) => ({
  persist: () => undefined,
  currentTarget: naLinha,
  nativeEvent: { pageX, pageY, touches: [], changedTouches: [], timestamp: 0 },
})

/** O dedo desce num ponto e sobe noutro, sem sair da linha. */
async function passarODedo(dx: number, dy = 0) {
  const linha = screen.getByRole('button')
  await fireEvent(linha, 'responderGrant', evento(180, 200))
  await fireEvent(linha, 'responderMove', evento(180 + dx, 200 + dy))
  await fireEvent(linha, 'responderRelease', evento(180 + dx, 200 + dy))
}

describe.each(LINHAS)('%s', (_nome, linha) => {
  beforeEach(async () => {
    const { Provedores } = criarProvedores(apiFalsa({ 'GET /api/v1/marca/': marcaDoClube() }))
    await render(<Provedores>{linha}</Provedores>)
  })

  it.each([120, -120, 40])('deslizar %s de lado não abre', async (distancia) => {
    await passarODedo(distancia)
    expect(aoTocar).not.toHaveBeenCalled()
  })

  it('tocar abre, também depois de um deslize', async () => {
    await passarODedo(120)
    aoTocar.mockClear()
    await passarODedo(6, 4)
    expect(aoTocar).toHaveBeenCalledTimes(1)
  })

  it('a ativação pelo leitor de tela, que não tem posição, abre', async () => {
    await passarODedo(120)
    aoTocar.mockClear()
    await fireEvent.press(screen.getByRole('button'))
    expect(aoTocar).toHaveBeenCalledTimes(1)
  })
})
