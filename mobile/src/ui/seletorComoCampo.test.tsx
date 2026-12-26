import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { apiFalsa } from '@/test/apiFalsa'
import { limparArmazenamento } from '@/test/armazenamentoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'
import { criarProvedores } from '@/test/provedores'

import { SeletorDeOpcao } from './index'

jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)

beforeEach(limparArmazenamento)

it('o seletor tem a altura, o respiro e o fundo de um campo (RNF-21)', async () => {
  const { Provedores } = criarProvedores(apiFalsa({ 'GET /api/v1/marca/': marcaDoClube() }))
  await render(
    <Provedores>
      <SeletorDeOpcao rotulo="Categoria" opcoes={[]} valor="" aoEscolher={() => undefined} />
    </Provedores>,
  )
  const seletor = await screen.findByRole('button', { name: /^Categoria/ })
  const estilo = StyleSheet.flatten(seletor.props.style as never) as Record<string, unknown>
  expect(estilo).toMatchObject({ minHeight: 50, paddingHorizontal: 14, borderRadius: 14 })
  expect(estilo.backgroundColor).toEqual(expect.any(String))
})
