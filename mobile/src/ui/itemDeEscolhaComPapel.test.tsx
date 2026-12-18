import { render, screen } from '@testing-library/react-native'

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

describe('item de escolha com papel (RNF-21)', () => {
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
