import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { apiFalsa } from '@/test/apiFalsa'
import { limparArmazenamento } from '@/test/armazenamentoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'
import { criarProvedores } from '@/test/provedores'

import { ItemDeEscolha } from './index'

jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)

beforeEach(limparArmazenamento)

async function mostrar(conteudo: React.ReactElement) {
  const { Provedores } = criarProvedores(apiFalsa({ 'GET /api/v1/marca/': marcaDoClube() }))
  await render(<Provedores>{conteudo}</Provedores>)
}

function flexShrinkDoRotulo(item: { children: unknown[] }): number {
  const rotulo = item.children[1] as { props: { style: unknown } }
  return (StyleSheet.flatten(rotulo.props.style as never) as { flexShrink: number }).flexShrink
}

function raioDoMarcador(item: { children: unknown[] }): number {
  const marcador = item.children[0] as { props: { style: unknown } }
  return (StyleSheet.flatten(marcador.props.style as never) as { borderRadius: number }).borderRadius
}

describe('item de escolha com papel (RNF-21)', () => {
  it('a escolha múltipla tem marcador quadrado e a única continua redonda', async () => {
    await mostrar(
      <>
        <ItemDeEscolha rotulo="Estatuto" escolhido papel="checkbox" aoEscolher={() => undefined} />
        <ItemDeEscolha rotulo="Institucional" escolhido aoEscolher={() => undefined} />
      </>,
    )

    const multipla = await screen.findByRole('checkbox', { name: 'Estatuto' })
    const unica = screen.getByRole('radio', { name: 'Institucional' })
    expect(raioDoMarcador(multipla)).toBeLessThan(raioDoMarcador(unica))
    expect(raioDoMarcador(unica)).toBe(11)
  })

  it('o rótulo quebra de linha em vez de passar do cartão', async () => {
    await mostrar(
      <ItemDeEscolha rotulo="D4 Ata de reunião A7" escolhido papel="checkbox" aoEscolher={() => undefined} />,
    )

    const item = await screen.findByRole('checkbox', { name: 'D4 Ata de reunião A7' })
    expect(flexShrinkDoRotulo(item)).toBe(1)
  })

  it('o papel checkbox e o estado marcado', async () => {
    await mostrar(
      <>
        <ItemDeEscolha rotulo="Estatuto" escolhido papel="checkbox" aoEscolher={() => undefined} />
        <ItemDeEscolha rotulo="Regimento" escolhido={false} papel="checkbox" aoEscolher={() => undefined} />
      </>,
    )

    expect(await screen.findByRole('checkbox', { name: 'Estatuto', checked: true })).toBeOnTheScreen()
    expect(screen.getByRole('checkbox', { name: 'Regimento', checked: false })).toBeOnTheScreen()
    expect(screen.queryByRole('radio')).toBeNull()
  })

  it('sem papel continua radio, com o estado marcado', async () => {
    await mostrar(
      <ItemDeEscolha rotulo="Institucional" escolhido aoEscolher={() => undefined} desabilitado />,
    )

    const item = await screen.findByRole('radio', { name: 'Institucional' })
    expect(item.props.accessibilityState).toEqual({ checked: true, disabled: true })
    expect(screen.queryByRole('checkbox')).toBeNull()
  })
})
