import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { renderRouter } from 'expo-router/testing-library'
import { AccessibilityInfo, Keyboard, StyleSheet } from 'react-native'

import { apiFalsa } from '@/test/apiFalsa'
import { limparArmazenamento } from '@/test/armazenamentoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'
import { criarProvedores } from '@/test/provedores'

import { Campo, CampoDeData, ComInformacao, Destaque, LinhaDeItem, Secao, Texto } from './index'

let mockEscala = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 3, fontScale: mockEscala }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)

beforeEach(() => {
  limparArmazenamento()
  mockEscala = 1
})

afterEach(() => {
  jest.restoreAllMocks()
})

const ORIGEM = { campo: 'Origem', texto: 'De onde veio o dinheiro.' }

async function mostrar(conteudo: React.ReactElement) {
  const { Provedores } = criarProvedores(apiFalsa({ 'GET /api/v1/marca/': marcaDoClube() }))
  await renderRouter({ index: () => <Provedores>{conteudo}</Provedores> })
}

const aoMudar = jest.fn()
const campo = <Campo rotulo="Origem (texto)" valor="" aoMudar={aoMudar} informacao={ORIGEM} testID="campo" />

const icone = () => screen.getByRole('button', { name: 'O que é Origem?' })
const fora = () => screen.getByTestId('informacao-fora', { includeHiddenElements: true })
const quadro = () => screen.queryByTestId('informacao-quadro')
const abrir = () => fireEvent.press(icone())
const estilo = (elemento: { props: { style?: unknown } }) =>
  StyleSheet.flatten(elemento.props.style as never) as Record<string, unknown>

describe('ícone de informação', () => {
  it('fica ao lado do rótulo, com alvo de 44, e não entra no nome do campo', async () => {
    await mostrar(campo)
    expect(estilo(icone())).toMatchObject({ minWidth: 44, minHeight: 44 })
    expect(screen.getByText('Origem (texto)')).toBeOnTheScreen()
    expect(screen.getByTestId('campo').props.accessibilityLabel).toBe('Origem (texto)')
    expect(quadro()).toBeNull()
  })

  it('sem explicação, não há ícone', async () => {
    await mostrar(<Campo rotulo="Origem" valor="" aoMudar={aoMudar} />)
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('tocar abre o quadro com o nome e o texto, sem mexer no campo', async () => {
    const soltar = jest.spyOn(Keyboard, 'dismiss')
    await mostrar(campo)
    await abrir()
    expect(within(quadro()!).getByText('Origem')).toBeOnTheScreen()
    expect(within(quadro()!).getByText('De onde veio o dinheiro.')).toBeOnTheScreen()
    expect(soltar).toHaveBeenCalled()
    expect(aoMudar).not.toHaveBeenCalled()
  })

  it.each([
    ['"Entendi"', () => fireEvent.press(screen.getByRole('button', { name: 'Entendi' }))],
    ['tocar fora', () => fireEvent.press(fora())],
    ['o Voltar do Android', () => act(async () => quadro()!.props.onRequestClose())],
  ])('%s fecha', async (_caso, fechar) => {
    await mostrar(campo)
    await abrir()
    await fechar()
    expect(quadro()).toBeNull()
    expect(screen.getByTestId('campo')).toBeOnTheScreen()
  })

  it('o foco vai ao texto e volta ao ícone', async () => {
    const focar = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => undefined)
    await mostrar(campo)
    await abrir()
    expect(screen.getByLabelText('Origem. De onde veio o dinheiro.')).toBeOnTheScreen()
    await fireEvent(quadro()!, 'show')
    expect(focar).toHaveBeenCalledTimes(1)
    await fireEvent.press(screen.getByRole('button', { name: 'Entendi' }))
    await waitFor(() => expect(focar).toHaveBeenCalledTimes(2))
    expect(focar.mock.calls.every(([, evento]) => evento === 'focus')).toBe(true)
    expect(focar.mock.calls[1]![0]).not.toBe(focar.mock.calls[0]![0])
  })

  it('cabe em 360 dp com a letra a 200%: rola, quebra a linha e mantém os alvos', async () => {
    mockEscala = 2
    await mostrar(campo)
    await abrir()
    const cartao = estilo(screen.getByTestId('informacao-cartao'))
    expect(cartao).toMatchObject({ width: '100%', maxWidth: 420 })
    const texto = within(quadro()!).getByText('De onde veio o dinheiro.')
    expect(texto.props.numberOfLines).toBeUndefined()
    expect(texto.props.allowFontScaling).not.toBe(false)
    const entendi = estilo(screen.getByRole('button', { name: 'Entendi' }))
    expect(Number(entendi.minHeight)).toBeGreaterThanOrEqual(44)
  })
})

describe('onde o ícone aparece', () => {
  it('no campo de data, junto do botão do calendário', async () => {
    await mostrar(
      <CampoDeData rotulo="Origem" valor="" aoMudar={aoMudar} informacao={ORIGEM} testID="data" />,
    )
    expect(icone()).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Abrir calendário: Origem' })).toBeOnTheScreen()
  })

  it('no título de uma seção, que continua cabeçalho com o mesmo nome', async () => {
    await mostrar(
      <Secao titulo="Origem" informacao={ORIGEM}>
        {null}
      </Secao>,
    )
    expect(screen.getByRole('header', { name: 'Origem' })).toBeOnTheScreen()
    expect(icone()).toBeOnTheScreen()
  })

  it('no destaque, com a cor de texto dele', async () => {
    await mostrar(<Destaque rotulo="Saldo" valor="R$ 1,00" informacao={ORIGEM} />)
    expect(icone()).toBeOnTheScreen()
  })

  it('ao lado de uma opção, ela continua ocupando a linha para o toque', async () => {
    await mostrar(
      <ComInformacao informacao={ORIGEM} linhaInteira>
        <Texto testID="opcao">Extrato</Texto>
      </ComInformacao>,
    )
    expect(estilo(screen.getByTestId('opcao').parent!)).toMatchObject({ flex: 1 })
  })

  it('numa linha que é botão, fora dele: um toque não aciona o outro', async () => {
    const aoTocar = jest.fn()
    await mostrar(
      <LinhaDeItem icone="wallet-outline" titulo="Origem" aoTocar={aoTocar} informacao={ORIGEM} />,
    )
    const linha = screen.getByRole('button', { name: 'Origem' })
    expect(within(linha).queryByRole('button', { name: 'O que é Origem?' })).toBeNull()
    await abrir()
    expect(aoTocar).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('button', { name: 'Entendi' }))
    await fireEvent.press(linha)
    expect(aoTocar).toHaveBeenCalledTimes(1)
    expect(quadro()).toBeNull()
  })
})
