import { correspondeBusca } from './normalizarBusca'

describe('normalização da busca local', () => {
  it('retorna verdadeiro para termo vazio ou só espaços', () => {
    expect(correspondeBusca('João Silva', '')).toBe(true)
    expect(correspondeBusca('João Silva', '   ')).toBe(true)
  })

  it.each([
    ['João Silva', 'joao'],
    ['João Silva', '  JOAO  '],
    ['João Silva', 'silva'],
    ['Mônica Souza', 'monica'],
    ['Mônica Souza', 'MÔN'],
    ['André Conceição', 'conceicao'],
    ['Ávila Pereira', 'avila'],
  ])('encontra %p com o termo %p ignorando acentos, caixa e espaços', (texto, termo) => {
    expect(correspondeBusca(texto, termo)).toBe(true)
  })

  it.each([
    ['João Silva', 'maria'],
    ['Mônica Souza', 'zzzz'],
    ['André Conceição', 'joao'],
  ])('não encontra %p com o termo %p', (texto, termo) => {
    expect(correspondeBusca(texto, termo)).toBe(false)
  })
})
