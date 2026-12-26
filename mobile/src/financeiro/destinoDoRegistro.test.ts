import { destinoDoEstorno, destinoDoLancamento } from './destinoDoRegistro'

const ID = '0190f000-0000-7000-8000-0000000000aa'
const ORIGEM = '0190f000-0000-7000-8000-0000000000bb'

describe('destino de um lançamento ou de um estorno (RF-104, RF-160)', () => {
  it.each([
    ['COBRANCA', { pathname: '/cobranca/[id]', params: { id: ID } }],
    ['ENTRADA', { pathname: '/entrada/[id]', params: { id: ID } }],
    ['SAIDA', { pathname: '/saida/[id]', params: { id: ID } }],
  ])('um lançamento de %s abre o próprio detalhe', (tipo, esperado) => {
    expect(destinoDoLancamento({ tipo, id: ID, original: null })).toEqual(esperado)
  })

  it('a entrada de devolução abre a saída de origem', () => {
    const devolucao = { tipo: 'ENTRADA', id: ID, original: { tipo: 'SAIDA', id: ORIGEM } }
    expect(destinoDoLancamento(devolucao)).toEqual({ pathname: '/saida/[id]', params: { id: ORIGEM } })
  })

  it.each([
    ['COBRANCA', '/cobranca/[id]'],
    ['ENTRADA', '/entrada/[id]'],
    ['SAIDA', '/saida/[id]'],
  ])('o lançamento de estorno de %s abre o original', (alvo, caminho) => {
    expect(destinoDoLancamento({ tipo: 'ESTORNO', id: ID, original: { tipo: alvo, id: ORIGEM } })).toEqual({
      pathname: caminho,
      params: { id: ORIGEM },
    })
    expect(destinoDoEstorno({ alvo_tipo: alvo, alvo_id: ORIGEM })).toEqual({
      pathname: caminho,
      params: { id: ORIGEM },
    })
  })

  it('tipo sem tela não tem destino', () => {
    expect(destinoDoLancamento({ tipo: 'ESTORNO', id: ID, original: null })).toBeNull()
    expect(destinoDoLancamento({ tipo: 'OUTRO', id: ID, original: null })).toBeNull()
    expect(destinoDoEstorno({ alvo_tipo: 'OUTRO', alvo_id: ORIGEM })).toBeNull()
  })
})
