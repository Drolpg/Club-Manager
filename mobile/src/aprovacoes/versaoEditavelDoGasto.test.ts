import { CONTEUDO_DO_GASTO } from '@/test/aprovacoesFalsas'

import { versaoEditavelDoGasto } from './conteudo'

describe('versão editável do gasto (RF-163, RNF-16)', () => {
  it('traz os IDs, os itens e a cotação da versão', () => {
    expect(versaoEditavelDoGasto(CONTEUDO_DO_GASTO)).toEqual({
      descricao: 'Bolas de treino',
      categoriaId: CONTEUDO_DO_GASTO.categoria_id,
      setorId: CONTEUDO_DO_GASTO.setor_id,
      itens: [
        { descricao: 'Bola oficial', valor: '100.00' },
        { descricao: 'Bomba de ar', valor: '50.00' },
      ],
      cotacao: { id: CONTEUDO_DO_GASTO.cotacao_id, nome: 'cotacao.pdf' },
      saidaOrigemId: null,
    })
  })

  it('sem cotação, a cotação é nula', () => {
    expect(versaoEditavelDoGasto({ ...CONTEUDO_DO_GASTO, cotacao_id: null })?.cotacao).toBeNull()
  })

  it('na versão de um complemento, traz a saída de origem', () => {
    const origem = '0190d000-0000-7000-8000-000000000001'
    const versao = versaoEditavelDoGasto({ ...CONTEUDO_DO_GASTO, saida_origem_id: origem })
    expect(versao?.saidaOrigemId).toBe(origem)
  })

  it.each([
    ['o conteúdo genérico', { descricao: 'Pedido de teste', valor: '150.00' }],
    ['sem a categoria', { ...CONTEUDO_DO_GASTO, categoria_id: undefined }],
    ['sem itens', { ...CONTEUDO_DO_GASTO, itens: [] }],
    ['com um item sem valor', { ...CONTEUDO_DO_GASTO, itens: [{ descricao: 'Bola' }] }],
    ['que não é objeto', 'texto'],
  ])('não reconhece %s', (_caso, conteudo) => {
    expect(versaoEditavelDoGasto(conteudo)).toBeNull()
  })
})
