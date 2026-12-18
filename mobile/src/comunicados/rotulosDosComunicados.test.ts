import {
  linhaDasContagens,
  linhaDoComunicado,
  ocultaSemMotivo,
  REACOES,
  textoDaReacao,
  textoDoTipoDeComunicado,
  totalDeComentarios,
} from './rotulos'

describe('rótulos dos comunicados', () => {
  it('traduz o tipo de comunicado e a reação, e um código desconhecido devolve o código', () => {
    expect(textoDoTipoDeComunicado('COMUNICADO')).toBe('Comunicado')
    expect(textoDoTipoDeComunicado('PAUTA')).toBe('Pauta')
    expect(textoDoTipoDeComunicado('NOVO')).toBe('NOVO')

    expect(textoDaReacao('CIENTE')).toBe('Ciente')
    expect(textoDaReacao('DE_ACORDO')).toBe('De acordo')
    expect(textoDaReacao('DUVIDA')).toBe('Dúvida')
    expect(textoDaReacao('COMEMORACAO')).toBe('Comemoração')
    expect(textoDaReacao('OUTRA')).toBe('OUTRA')
  })

  it('mantém a ordem das quatro reações', () => {
    expect(REACOES).toEqual(['CIENTE', 'DE_ACORDO', 'DUVIDA', 'COMEMORACAO'])
  })

  it('monta a linha do comunicado recortando data e hora sem fuso, com editado e fixado', () => {
    const base = {
      tipo: 'PAUTA',
      autor: { nome: 'Carlos Autor' },
      publicado_em: '2026-12-10T23:45:00-03:00',
      editado: false,
      fixado: false,
    }

    expect(linhaDoComunicado(base)).toBe('Pauta · Carlos Autor · 10/12/2026 23:45')
    expect(linhaDoComunicado({ ...base, editado: true })).toBe(
      'Pauta · Carlos Autor · 10/12/2026 23:45 · editado',
    )
    expect(linhaDoComunicado({ ...base, fixado: true })).toBe(
      'Pauta · Carlos Autor · 10/12/2026 23:45 · fixado',
    )
    expect(linhaDoComunicado({ ...base, editado: true, fixado: true })).toBe(
      'Pauta · Carlos Autor · 10/12/2026 23:45 · editado · fixado',
    )
  })

  it('monta a linha das quatro contagens na ordem das reações', () => {
    expect(linhaDasContagens({ CIENTE: 2, DE_ACORDO: 1, DUVIDA: 0, COMEMORACAO: 3 })).toBe(
      'Ciente 2 · De acordo 1 · Dúvida 0 · Comemoração 3',
    )
    expect(linhaDasContagens({})).toBe('Ciente 0 · De acordo 0 · Dúvida 0 · Comemoração 0')
  })

  it('formata o total de comentários no singular e no plural', () => {
    expect(totalDeComentarios(0)).toBe('0 comentários')
    expect(totalDeComentarios(1)).toBe('1 comentário')
    expect(totalDeComentarios(2)).toBe('2 comentários')
  })

  it('oculta sem motivo só quando o autor do comentário é o próprio usuário da sessão', () => {
    const comentario = { autor: { id: 'u-autor' } }

    expect(ocultaSemMotivo(comentario, 'u-autor')).toBe(true)
    expect(ocultaSemMotivo(comentario, 'u-outro')).toBe(false)
    expect(ocultaSemMotivo(comentario, null)).toBe(false)
    expect(ocultaSemMotivo(comentario, undefined)).toBe(false)
  })
})
