import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { apiFalsa } from '@/test/apiFalsa'
import { limparArmazenamento } from '@/test/armazenamentoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'
import { criarProvedores } from '@/test/provedores'

import { ItemDeEscolha } from './index'

jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)

beforeEach(limparArmazenamento)

const opacidade = (item: { props: Record<string, unknown> }) =>
  (StyleSheet.flatten(item.props.style as never) as { opacity?: number }).opacity ?? 1

describe('item de escolha desabilitado (RNF-21)', () => {
  it.each(['radio', 'checkbox'] as const)('%s desabilitado fica esmaecido e diz o estado', async (papel) => {
    const { Provedores } = criarProvedores(apiFalsa({ 'GET /api/v1/marca/': marcaDoClube() }))
    await render(
      <Provedores>
        <ItemDeEscolha rotulo="Livre" escolhido={false} papel={papel} aoEscolher={() => undefined} />
        <ItemDeEscolha
          rotulo="Preso"
          escolhido={false}
          papel={papel}
          aoEscolher={() => undefined}
          desabilitado
        />
      </Provedores>,
    )

    const preso = await screen.findByRole(papel, { name: 'Preso' })
    expect(preso).toBeDisabled()
    expect(opacidade(preso)).toBeLessThan(1)
    expect(opacidade(screen.getByRole(papel, { name: 'Livre' }))).toBe(1)
  })
})
