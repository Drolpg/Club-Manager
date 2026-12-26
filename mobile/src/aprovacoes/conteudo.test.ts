import { conteudoDoGasto } from './conteudo'

// O gasto é reconhecido pela forma do conteúdo que a API devolve, nunca pelo código do tipo (RNF-16).
const GASTO = {
  descricao: 'Bolas de treino',
  categoria_id: '0190a0b0-0000-7000-8000-00000000c001',
  categoria_nome: 'Material esportivo',
  setor_id: '0190a0b0-0000-7000-8000-00000000c002',
  setor_nome: 'Futebol',
  itens: [
    { descricao: 'Bola oficial', valor: '100.00' },
    { descricao: 'Bomba de ar', valor: '50.00' },
  ],
  cotacao_id: '0190a0b0-0000-7000-8000-00000000c003',
  cotacao_nome: 'cotacao.pdf',
  saida_origem_id: null,
}

describe('reconhecimento do conteúdo do gasto', () => {
  it('reconhece o gasto completo, com cotação', () => {
    expect(conteudoDoGasto(GASTO)).toEqual({
      descricao: 'Bolas de treino',
      categoria: 'Material esportivo',
      setor: 'Futebol',
      itens: [
        { descricao: 'Bola oficial', valor: '100.00' },
        { descricao: 'Bomba de ar', valor: '50.00' },
      ],
      cotacao: { id: '0190a0b0-0000-7000-8000-00000000c003', nome: 'cotacao.pdf' },
    })
  })

  it('reconhece o gasto sem cotação', () => {
    expect(conteudoDoGasto({ ...GASTO, cotacao_id: null, cotacao_nome: '' })?.cotacao).toBeNull()
  })

  it('sem o nome da categoria ou do setor, mostra o ID, como o site', () => {
    const semNomes = conteudoDoGasto({ ...GASTO, categoria_nome: '', setor_nome: '' })
    expect(semNomes?.categoria).toBe(GASTO.categoria_id)
    expect(semNomes?.setor).toBe(GASTO.setor_id)
  })

  it.each([
    ['sem itens', { ...GASTO, itens: undefined }],
    ['com a lista de itens vazia', { ...GASTO, itens: [] }],
    ['com valor de item em número', { ...GASTO, itens: [{ descricao: 'Bola', valor: 100 }] }],
    ['com item sem descrição', { ...GASTO, itens: [{ valor: '100.00' }] }],
    ['sem descrição', { ...GASTO, descricao: undefined }],
    ['sem o setor', { ...GASTO, setor_id: undefined }],
    ['com a cotação em número', { ...GASTO, cotacao_id: 7 }],
    ['nulo', null],
    ['texto', 'Bolas de treino'],
    ['lista', [GASTO]],
    ['de demonstração', { descricao: 'Pedido', valor: '150.00' }],
    ['de evento', { titulo: 'Jantar', inicio: '2026-12-20T20:00:00-03:00', local: 'Sede' }],
  ])('não reconhece o conteúdo %s', (_caso, conteudo) => {
    expect(conteudoDoGasto(conteudo)).toBeNull()
  })
})
