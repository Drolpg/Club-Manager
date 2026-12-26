import { conteudoDoEvento, conteudoDoGasto } from './conteudo'

const EVENTO = {
  evento_id: '7d2f2b8e-0000-4000-8000-000000000001',
  titulo: 'Amistoso',
  descricao: 'Jogo de fim de ano',
  inicio: '2026-12-20T19:30:00-03:00',
  local: 'Campo do bairro',
  categoria_id: '7d2f2b8e-0000-4000-8000-000000000002',
  categoria_nome: 'Jogo',
  envolve_custo: true,
}

describe('conteúdo do evento numa solicitação', () => {
  it('reconhece o conteúdo do evento pela forma', () => {
    expect(conteudoDoEvento(EVENTO)).toEqual({
      eventoId: EVENTO.evento_id,
      titulo: 'Amistoso',
      data: '20/12/2026',
      hora: '19:30',
      local: 'Campo do bairro',
      categoria: 'Jogo',
      envolveCusto: true,
    })
    expect(conteudoDoEvento({ ...EVENTO, envolve_custo: false })?.envolveCusto).toBe(false)
  })

  it.each([
    ['sem o evento', { ...EVENTO, evento_id: undefined }],
    ['sem o título', { ...EVENTO, titulo: undefined }],
    ['com o início em número', { ...EVENTO, inicio: 7 }],
    ['de gasto', { descricao: 'Bolas', categoria_id: 'c', setor_id: 's', itens: [] }],
    ['genérico', { descricao: 'Pedido', valor: '150.00' }],
    ['nulo', null],
    ['texto', 'Amistoso'],
    ['lista', [EVENTO]],
  ])('não reconhece o conteúdo %s', (_caso, conteudo) => {
    expect(conteudoDoEvento(conteudo)).toBeNull()
  })

  it('o conteúdo do evento não é reconhecido como gasto', () => {
    expect(conteudoDoGasto(EVENTO)).toBeNull()
  })
})
