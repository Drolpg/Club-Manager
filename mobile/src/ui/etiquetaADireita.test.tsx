// A etiqueta de situação encosta na borda direita, embaixo do valor, também quando ele é mais largo que ela.
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { ItemDaLista } from '@/aprovacoes/ItemDaLista'
import { apiFalsa } from '@/test/apiFalsa'
import { itemDaLista } from '@/test/aprovacoesFalsas'
import { marcaDoClube } from '@/test/marcaFalsa'
import { criarProvedores } from '@/test/provedores'

import { CorpoDoRegistro } from './index'

let mockEscala = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 3, fontScale: mockEscala }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)

const EM_LISTA = (
  <CorpoDoRegistro titulo="Mensalidade" valor="R$ 100.000,00" selos={[{ texto: 'Ativa', tom: 'ok' }]} />
)
const APROVADO = {
  ...itemDaLista({ situacao: 'APROVADA', valor: '100000.00' }),
  setor_nome: null,
  parada: false,
}
const EM_APROVACOES = <ItemDaLista item={APROVADO} />

it.each([
  ['listas do financeiro', 1, 'flex-end', EM_LISTA],
  ['listas do financeiro', 2, 'flex-start', EM_LISTA],
  ['Aprovações', 1, 'flex-end', EM_APROVACOES],
  ['Aprovações', 2, 'flex-start', EM_APROVACOES],
] as const)('%s, com a letra a %s: %s', async (_onde, escala, lado, conteudo) => {
  mockEscala = escala
  const { Provedores } = criarProvedores(apiFalsa({ 'GET /api/v1/marca/': marcaDoClube() }))
  await render(<Provedores>{conteudo}</Provedores>)
  const etiqueta = screen.getByLabelText(/^Situação: /)
  expect(StyleSheet.flatten(etiqueta.props.style).alignSelf).toBe(lado)
})
