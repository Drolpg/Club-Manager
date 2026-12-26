import { categoriaSugerida, descricaoSugerida } from './orcamento'

describe('sugestões do orçamento do evento', () => {
  it('sugere a descrição com o título, cortada no limite da API', () => {
    expect(descricaoSugerida('Festa de fim de ano')).toBe('Orçamento: Festa de fim de ano')
    expect(descricaoSugerida('x'.repeat(300))).toHaveLength(200)
  })

  it('sugere a categoria "Eventos" ou, sem ela, a primeira', () => {
    const material = { id: 'm', nome: 'Material' }
    const eventos = { id: 'e', nome: 'Eventos' }
    expect(categoriaSugerida([material, eventos])).toBe('e')
    expect(categoriaSugerida([material])).toBe('m')
    expect(categoriaSugerida([])).toBeNull()
  })
})
