// Com a fonte grande, a observação desce para a linha de baixo em vez de espremer o rótulo (RNF-21). O Jest
// não mede largura: o teste confere a regra de disposição; o resultado na tela é visto no aparelho.
import { render, screen } from '@testing-library/react-native'
import { StyleSheet, type ViewStyle } from 'react-native'

import { apiFalsa } from '@/test/apiFalsa'
import { limparArmazenamento } from '@/test/armazenamentoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'
import { criarProvedores } from '@/test/provedores'

import { ItemDeEscolha } from './index'

jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)

beforeEach(limparArmazenamento)

it('o rótulo e a observação dividem um bloco que quebra a linha e cede largura ao marcador', async () => {
  const { Provedores } = criarProvedores(apiFalsa({ 'GET /api/v1/marca/': marcaDoClube() }))
  await render(
    <Provedores>
      <ItemDeEscolha rotulo="Claro" observacao="padrão do clube" escolhido aoEscolher={() => undefined} />
    </Provedores>,
  )

  const rotulo = await screen.findByText('Claro')
  const observacao = screen.getByText('padrão do clube')
  const bloco = rotulo.parent!

  expect(observacao.parent).toBe(bloco)
  expect(StyleSheet.flatten(bloco.props.style as ViewStyle)).toMatchObject({
    flexDirection: 'row',
    flexWrap: 'wrap',
    flexShrink: 1,
  })
  expect(screen.getByRole('radio', { name: 'Claro, padrão do clube' })).toBeChecked()
})
