import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { apiFalsa } from '@/test/apiFalsa'
import { limparArmazenamento } from '@/test/armazenamentoFalso'
import { MARCA_DO_CLUBE, marcaDoClube } from '@/test/marcaFalsa'
import { criarProvedores } from '@/test/provedores'

import { Atalhos, Botao, Cartao, Destaque, Esqueleto, LinhaDeItem, Texto } from './index'

jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)

beforeEach(limparArmazenamento)

const DESTAQUE = {
  '--destaque-fundo': '#111111',
  '--destaque-luz': '#222222',
  '--destaque-texto': '#EEEEEE',
  '--destaque-texto-suave': '#CCCCCC',
  '--destaque-aviso': '#FFBB00',
  '--destaque-acao': '#3366FF',
  '--destaque-texto-sobre-acao': '#000033',
}

function estilo(elemento: { props: { style?: unknown } }) {
  return StyleSheet.flatten(elemento.props.style as never) as Record<string, unknown>
}

async function mostrar(conteudo: React.ReactElement) {
  const temas = { ...MARCA_DO_CLUBE.temas, claro: { ...MARCA_DO_CLUBE.temas.claro, ...DESTAQUE } }
  const { Provedores } = criarProvedores(apiFalsa({ 'GET /api/v1/marca/': marcaDoClube({ temas }) }))
  await render(<Provedores>{conteudo}</Provedores>)
}

describe('destaque', () => {
  it('usa só as cores do destaque que a API entrega, com o valor na fonte dos valores', async () => {
    await mostrar(<Destaque rotulo="Saldo livre hoje" valor="R$ 10,00" testID="destaque" />)
    const caixa = await screen.findByTestId('destaque')
    await waitFor(() => expect(estilo(caixa).backgroundColor).toBe('#111111'))
    expect(estilo(screen.getByText('Saldo livre hoje')).color).toBe('#CCCCCC')
    expect(estilo(screen.getByText('R$ 10,00'))).toMatchObject({
      color: '#EEEEEE',
      fontFamily: 'Outfit_500Medium',
    })
  })

  it('o brilho é decorativo, fica fora da leitura', async () => {
    await mostrar(<Destaque rotulo="Saldo livre hoje" valor="R$ 10,00" testID="destaque" />)
    await screen.findByTestId('destaque')
    expect(screen.queryByTestId('destaque-luz')).toBeNull()
    expect(screen.getByTestId('destaque-luz', { includeHiddenElements: true })).toBeTruthy()
  })

  it('o botão do destaque usa a cor de ação dele', async () => {
    await mostrar(<Botao rotulo="Abrir" variante="destaque" aoTocar={() => {}} testID="acao" />)
    const botao = await screen.findByTestId('acao')
    await waitFor(() => expect(estilo(botao).backgroundColor).toBe('#3366FF'))
    expect(estilo(within(botao).getByText('Abrir')).color).toBe('#000033')
  })
})

describe('linha de item e cartão', () => {
  it('com toque é um botão de 44 que lê título, detalhe e valor', async () => {
    const aoTocar = jest.fn()
    await mostrar(
      <Cartao>
        <LinhaDeItem
          icone="wallet-outline"
          titulo="Em validação"
          detalhe="1 pagamento"
          valor="R$ 5,00"
          aoTocar={aoTocar}
        />
      </Cartao>,
    )
    const linha = await screen.findByRole('button', { name: 'Em validação, 1 pagamento, R$ 5,00' })
    expect(estilo(linha).minHeight).toBeGreaterThanOrEqual(44)
    await fireEvent.press(linha)
    expect(aoTocar).toHaveBeenCalled()
  })

  it('sem toque é só texto', async () => {
    await mostrar(<LinhaDeItem icone="wallet-outline" titulo="Inadimplência" detalhe="nenhuma" />)
    expect(await screen.findByText('Inadimplência')).toBeOnTheScreen()
    expect(screen.queryByRole('button')).toBeNull()
  })
})

describe('atalhos', () => {
  it('cada um é um botão de 44 com rótulo, e leva aonde diz', async () => {
    const aoTocar = jest.fn()
    await mostrar(
      <Atalhos itens={[{ chave: 'eventos', rotulo: 'Eventos', icone: 'calendar-outline', aoTocar }]} />,
    )
    const atalho = await screen.findByRole('button', { name: 'Eventos' })
    expect(estilo(atalho).minHeight).toBeGreaterThanOrEqual(44)
    await fireEvent.press(atalho)
    expect(aoTocar).toHaveBeenCalled()
  })

  it('sem itens não desenha nada', async () => {
    await mostrar(
      <>
        <Atalhos itens={[]} />
        <Texto>depois</Texto>
      </>,
    )
    expect(await screen.findByText('depois')).toBeOnTheScreen()
    expect(screen.queryByTestId('atalhos')).toBeNull()
  })
})

describe('esqueleto', () => {
  it('anuncia o carregamento e não mostra número nenhum', async () => {
    await mostrar(<Esqueleto />)
    expect(await screen.findByLabelText('Carregando')).toBeOnTheScreen()
    expect(screen.queryByText(/\d/)).toBeNull()
  })
})
