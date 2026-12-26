import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { apiFalsa } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { apiDoPainel } from '@/test/painelFalso'
import { criarProvedores } from '@/test/provedores'

import { Atalhos } from './index'

let mockEscala = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 3, fontScale: mockEscala }),
}))
jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  mockEscala = 1
})

function estilo(elemento: { props: { style?: unknown } }) {
  return StyleSheet.flatten(elemento.props.style as never) as Record<string, unknown>
}

async function mostrarAtalho() {
  const { Provedores } = criarProvedores(apiFalsa({ 'GET /api/v1/marca/': marcaDoClube() }))
  await render(
    <Provedores>
      <Atalhos itens={[{ chave: 'd', rotulo: 'Documentos', icone: 'document-outline', aoTocar: () => {} }]} />
    </Provedores>,
  )
  return screen.findByTestId('atalho-d')
}

// Vistos no emulador em 360 dp: "Documentos" partia no meio da palavra e a aba "Mais" ficava cortada.
describe('tela de 360 dp (RNF-21)', () => {
  it.each([
    [1, 0],
    [1.3, '46%'],
    [2, '100%'],
  ])('com a fonte em %s, a base do atalho é %s', async (escala, base) => {
    mockEscala = escala
    expect(estilo(await mostrarAtalho()).flexBasis).toBe(base)
  })

  it('em quatro colunas, o rótulo usa 12 para a palavra caber', async () => {
    await mostrarAtalho()
    expect(estilo(screen.getByText('Documentos')).fontSize).toBe(12)
  })

  it('o rótulo fica numa linha só e encolhe em vez de partir a palavra', async () => {
    await mostrarAtalho()
    expect(screen.getByText('Documentos').props).toMatchObject({
      numberOfLines: 1,
      adjustsFontSizeToFit: true,
    })
  })

  it('as cinco abas usam pouco respiro lateral, para a última não sair da tela', async () => {
    guardado.set('cm.token', 'cma_guardado')
    await abrirApp(apiDoPainel())

    expect(estilo(await screen.findByTestId('aba-mais')).paddingHorizontal).toBe(4)
  })
})
