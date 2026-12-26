import { render, screen, waitFor, within } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { apiFalsa } from '@/test/apiFalsa'
import { limparArmazenamento } from '@/test/armazenamentoFalso'
import { MARCA_DO_CLUBE, marcaDoClube } from '@/test/marcaFalsa'
import { criarProvedores } from '@/test/provedores'

import { Atalhos, Botao, Cartao, Destaque, LinhaDeItem, Selo, Tela, Texto } from './index'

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

const TOKENS = {
  '--tela-fundo': '#010101',
  '--tela-luz': '#020202',
  '--tela-luz-suave': '#030303',
  '--cartao-fundo': '#040404',
  '--cartao-sutil': '#050505',
  '--cartao-borda': '#060606',
  '--destaque-fundo': '#070707',
  '--destaque-luz': '#080808',
  '--destaque-borda': '#090909',
  '--destaque-filete': '#0A0A0A',
  '--marca-texto-destaque': '#0B0B0B',
  '--aviso': '#0C0C0C',
}
const ESCONDIDOS = { includeHiddenElements: true }

type Elemento = { props: { style?: unknown } }
type No = { type: string; props: Record<string, unknown>; children: (No | string)[] | null }

function estilo(elemento: Elemento) {
  return StyleSheet.flatten(elemento.props.style as never) as Record<string, unknown>
}

async function mostrar(conteudo: React.ReactElement) {
  const temas = { ...MARCA_DO_CLUBE.temas, claro: { ...MARCA_DO_CLUBE.temas.claro, ...TOKENS } }
  const { Provedores } = criarProvedores(apiFalsa({ 'GET /api/v1/marca/': marcaDoClube({ temas }) }))
  await render(<Provedores>{conteudo}</Provedores>)
}

// Os gradientes não têm rótulo nem testID: são achados na árvore desenhada.
function gradientes(tipo: string): Record<string, unknown>[] {
  const achados: Record<string, unknown>[] = []
  const visitar = (no: No | string | null) => {
    if (no === null || typeof no === 'string') return
    if (no.type === tipo) achados.push(no.props)
    no.children?.forEach(visitar)
  }
  const raiz = screen.toJSON() as unknown as No | No[] | null
  for (const no of Array.isArray(raiz) ? raiz : [raiz]) visitar(no)
  return achados
}

const medidas = ({ cx, cy, rx, ry }: Record<string, unknown>) => [cx, cy, rx, ry].map(Number)

describe('luz do modelo', () => {
  it('a tela tem duas luzes no topo, atrás do conteúdo e fora da leitura e do toque', async () => {
    await mostrar(
      <Tela testID="tela">
        <Texto>conteúdo</Texto>
      </Tela>,
    )
    const luz = await screen.findByTestId('tela-luz', ESCONDIDOS)
    await waitFor(() => expect(estilo(luz).backgroundColor).toBe('#010101'))

    expect(screen.queryByTestId('tela-luz')).toBeNull()
    expect(luz.props).toMatchObject({
      pointerEvents: 'none',
      accessibilityElementsHidden: true,
      importantForAccessibility: 'no-hide-descendants',
    })
    expect(estilo(luz)).toMatchObject({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 })
    // A suave por baixo e a do clube por cima, nas elipses com que a API garante o contraste.
    const [suave, principal] = gradientes('RNSVGRadialGradient').map(medidas)
    expect(suave).toEqual([378, 64, 420, 300])
    expect(principal?.[0]).toBeCloseTo(43.2)
    expect(principal?.slice(1)).toEqual([-48, 520, 340])
  })

  it('o destaque tem a luz no canto superior esquerdo, a borda e o filete', async () => {
    await mostrar(<Destaque rotulo="Saldo livre hoje" valor="R$ 10,00" testID="destaque" />)
    const caixa = await screen.findByTestId('destaque')
    await waitFor(() => expect(estilo(caixa).borderColor).toBe('#090909'))

    expect(estilo(caixa)).toMatchObject({ borderWidth: 1, borderRadius: 22, padding: 20 })
    expect(gradientes('RNSVGRadialGradient').map(medidas)).toEqual([[0, 0, 360, 220]])
    const filete = screen.getByTestId('destaque-filete', ESCONDIDOS)
    expect(estilo(filete)).toMatchObject({ top: 0, left: 24, right: 24, height: 1 })
    expect(screen.queryByTestId('destaque-filete')).toBeNull()
  })

  it('o valor do destaque tem 40, numa linha que encolhe em vez de partir o número', async () => {
    await mostrar(<Destaque rotulo="Saldo livre hoje" valor="R$ 1.234.567,89" testID="destaque" />)
    const valor = await screen.findByText('R$ 1.234.567,89')

    expect(estilo(valor)).toMatchObject({ fontFamily: 'Outfit_500Medium', fontSize: 40 })
    expect(valor.props).toMatchObject({ numberOfLines: 1, adjustsFontSizeToFit: true })
  })
})

describe('peças do modelo', () => {
  it('o título usa Outfit 600 em 30, e uma base menor com a letra grande', async () => {
    await mostrar(<Texto variante="titulo">Aprovações</Texto>)
    expect(estilo(await screen.findByText('Aprovações'))).toMatchObject({
      fontFamily: 'Outfit_600SemiBold',
      fontSize: 30,
    })

    mockEscala = 2
    await mostrar(<Texto variante="titulo">Notificações</Texto>)
    expect(estilo(await screen.findByText('Notificações')).fontSize).toBe(24)
  })

  it('o atalho é um bloco de 54 só com o ícone, com o nome fora dele', async () => {
    const aoTocar = () => {}
    await mostrar(
      <Atalhos itens={[{ chave: 'd', rotulo: 'Documentos', icone: 'document-outline', aoTocar }]} />,
    )
    const bloco = await screen.findByTestId('bloco-do-atalho-d')
    await waitFor(() => expect(estilo(bloco).backgroundColor).toBe('#040404'))

    expect(estilo(bloco)).toMatchObject({ width: 54, height: 54, borderRadius: 18, borderWidth: 1 })
    expect(within(bloco).queryByText('Documentos')).toBeNull()
    expect(within(screen.getByTestId('atalho-d')).getByText('Documentos')).toBeOnTheScreen()
  })

  it('o cartão de linhas separa as linhas com uma divisória, menos a primeira', async () => {
    await mostrar(
      <Cartao tipo="linhas" testID="cartao">
        <LinhaDeItem icone="wallet-outline" titulo="Um" testID="um" />
        {null}
        <LinhaDeItem icone="wallet-outline" titulo="Dois" valor="7" testID="dois" />
      </Cartao>,
    )
    const cartao = await screen.findByTestId('cartao')
    await waitFor(() => expect(estilo(cartao).borderColor).toBe('#060606'))

    expect(estilo(cartao)).toMatchObject({ borderRadius: 22, paddingHorizontal: 16, paddingVertical: 6 })
    const divisorias = (cartao.children as unknown as Elemento[]).map((no) => estilo(no)?.borderTopWidth)
    expect(divisorias).toEqual([undefined, 1])
  })

  it('a linha tem o ícone num círculo de 42 e o número à direita, em Outfit', async () => {
    await mostrar(<LinhaDeItem icone="wallet-outline" titulo="A validar" valor="7" testID="linha" />)
    const icone = await screen.findByTestId('linha-icone', ESCONDIDOS)
    expect(estilo(icone)).toMatchObject({ width: 42, height: 42, borderRadius: 21 })
    const numero = screen.getByText('7')
    expect(estilo(numero)).toMatchObject({ fontFamily: 'Outfit_600SemiBold', fontSize: 16 })
    // É filho direto da linha, e não da coluna do título.
    expect(estilo(numero.parent as unknown as Elemento).flexDirection).toBe('row')
  })

  it('com a letra grande, o número desce para baixo do título', async () => {
    mockEscala = 2
    await mostrar(<LinhaDeItem icone="wallet-outline" titulo="A validar" valor="7" testID="linha" />)
    expect(estilo((await screen.findByText('7')).parent as unknown as Elemento).flexDirection).not.toBe('row')
  })

  it('o selo é um contorno na cor do tom, com a situação escrita', async () => {
    await mostrar(<Selo texto="Em validação" tom="aviso" rotulo="Situação: Em validação" testID="selo" />)
    const selo = await screen.findByLabelText('Situação: Em validação')
    const texto = screen.getByText('Em validação')
    await waitFor(() => expect(estilo(texto).color).toBe('#0C0C0C'))

    expect(estilo(selo)).toMatchObject({
      borderWidth: 1,
      borderRadius: 8,
      borderColor: '#0C0C0C73',
      paddingVertical: 4,
      paddingHorizontal: 10,
      alignSelf: 'flex-start',
    })
    expect(estilo(texto)).toMatchObject({ fontFamily: 'Inter_600SemiBold', fontSize: 12 })
  })

  it('o botão tem 46 de altura, e o neutro não usa a cor secundária do clube', async () => {
    await mostrar(
      <>
        <Botao rotulo="Analisar" aoTocar={() => {}} testID="cheio" />
        <Botao rotulo="Contestar" variante="secundario" aoTocar={() => {}} testID="neutro" />
        <Botao rotulo="Ver eventos" variante="link" aoTocar={() => {}} testID="link" />
      </>,
    )
    const neutro = await screen.findByTestId('neutro')
    await waitFor(() => expect(estilo(neutro).backgroundColor).toBe('#050505'))

    expect(estilo(neutro)).toMatchObject({ minHeight: 46, borderRadius: 14, paddingHorizontal: 20 })
    expect(estilo(neutro).boxShadow).toBeUndefined()
    expect(estilo(within(neutro).getByText('Contestar'))).toMatchObject({ color: '#052E16', fontSize: 14 })
    expect(estilo(screen.getByTestId('cheio')).boxShadow).toBe('0px 10px 26px -10px #0A7D32')
    const link = screen.getByTestId('link')
    expect(estilo(link).minHeight).toBeGreaterThanOrEqual(44)
    expect(estilo(link).backgroundColor).toBe('transparent')
    expect(estilo(within(link).getByText('Ver eventos')).color).toBe('#0B0B0B')
  })
})

describe('atalhos dentro das margens', () => {
  it('sobra respiro entre o nome mais largo e a borda dos cartões', async () => {
    const aoTocar = () => {}
    await mostrar(
      <Atalhos itens={[{ chave: 'd', rotulo: 'Documentos', icone: 'document-outline', aoTocar }]} />,
    )
    expect(estilo(await screen.findByTestId('atalhos'))).toMatchObject({ paddingHorizontal: 4, columnGap: 4 })
  })
})

describe('botão principal', () => {
  it.each([
    ['claro', '#0D0D0D', '#0E0E0E'],
    ['escuro', '#CC0099', '#0F0F0F'],
    ['neutro', '#0D0D0D', '#0E0E0E'],
  ])('no tema %s, usa as cores de botão que a API manda para ele', async (tema, fundo, letra) => {
    const botao = {
      '--marca-primaria': '#0D0D0D',
      '--texto-sobre-primaria': '#0E0E0E',
      '--destaque-acao': '#CC0099',
      '--destaque-texto-sobre-acao': '#0F0F0F',
    }
    const { claro, escuro, neutro } = MARCA_DO_CLUBE.temas
    const temas = {
      claro: { ...claro, ...botao },
      escuro: { ...escuro, ...botao },
      neutro: { ...neutro, ...botao },
    }
    const marca = marcaDoClube({ temas, tema_padrao: tema })
    const { Provedores } = criarProvedores(apiFalsa({ 'GET /api/v1/marca/': marca }))
    await render(
      <Provedores>
        <Botao rotulo="Aprovar" aoTocar={() => {}} />
      </Provedores>,
    )

    await waitFor(() => expect(estilo(screen.getByRole('button')).backgroundColor).toBe(fundo))
    expect(estilo(screen.getByText('Aprovar')).color).toBe(letra)
  })
})
