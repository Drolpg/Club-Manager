// O " · " fica preso ao que vem antes: com a letra grande, a linha quebra depois dele, nunca antes.
import { render, screen } from '@testing-library/react-native'

import { ItemDaLista } from '@/aprovacoes/ItemDaLista'
import { apiFalsa } from '@/test/apiFalsa'
import { itemDaLista } from '@/test/aprovacoesFalsas'
import { marcaDoClube } from '@/test/marcaFalsa'
import { criarProvedores } from '@/test/provedores'

import { CorpoDoRegistro, Texto } from './index'

jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)

async function mostrar(conteudo: React.ReactElement) {
  const { Provedores } = criarProvedores(apiFalsa({ 'GET /api/v1/marca/': marcaDoClube() }))
  await render(<Provedores>{conteudo}</Provedores>)
}

it('num texto só, o espaço antes do ponto não quebra', async () => {
  await mostrar(<Texto testID="linha">Pauta · Autor · editado</Texto>)
  expect(screen.getByTestId('linha').props.children).toBe('Pauta\u00a0· Autor\u00a0· editado')
})

it('entre pedaços que quebram inteiros, o ponto vai junto do pedaço de antes', async () => {
  await mostrar(<CorpoDoRegistro titulo="Item" detalhes={[['Semanal', 'sexta-feira']]} />)
  const ponto = screen.getByText('·')
  expect(ponto.parent).toBe(screen.getByText('Semanal').parent)
  expect(ponto.parent).not.toBe(screen.getByText('sexta-feira').parent)
})

it('um pedaço sozinho não tem ponto', async () => {
  await mostrar(<CorpoDoRegistro titulo="Item" detalhes={[['Semanal']]} />)
  expect(screen.queryByText('·')).toBeNull()
})

it('em Aprovações, o tipo do pedido não começa pelo ponto', async () => {
  const item = { ...itemDaLista({ tipo_nome: 'Solicitação de gasto' }), setor_nome: null, parada: false }
  await mostrar(<ItemDaLista item={item} />)
  expect(screen.getByText('Solicitação de gasto')).toBeOnTheScreen()
  expect(screen.getByText('·').parent).toBe(screen.getByText(item.solicitante.nome).parent)
})
