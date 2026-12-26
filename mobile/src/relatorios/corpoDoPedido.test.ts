import { corpoDoPedido, FORMAS, RASCUNHO_VAZIO } from './corpoDoPedido'

const rascunho = (parcial: Partial<typeof RASCUNHO_VAZIO>) => ({ ...RASCUNHO_VAZIO, ...parcial })

describe('corpo do pedido de relatório (RF-168, RNF-16)', () => {
  it('período: com o mês preenchido, só o mês', () => {
    const preenchido = rascunho({ mes: '11/2026', de: '01/11/2026', ate: '02/11/2026', soPendentes: true })
    expect(corpoDoPedido('PERIODO', preenchido)).toEqual({ mes: '2026-11' })
  })

  it('período: sem o mês, de e até', () => {
    expect(corpoDoPedido('PERIODO', rascunho({ de: '1/11/2026', ate: '30/11/2026' }))).toEqual({
      de: '2026-11-01',
      ate: '2026-11-30',
    })
  })

  it('período com pendentes leva a escolha, marcada ou não', () => {
    expect(corpoDoPedido('PERIODO_E_PENDENTES', rascunho({ mes: '11/2026' }))).toEqual({
      mes: '2026-11',
      so_pendentes: false,
    })
    expect(corpoDoPedido('PERIODO_E_PENDENTES', rascunho({ mes: '11/2026', soPendentes: true }))).toEqual({
      mes: '2026-11',
      so_pendentes: true,
    })
  })

  it('meses: de e até em aaaa-mm', () => {
    expect(corpoDoPedido('MESES', rascunho({ de: '1/2026', ate: '12/2026' }))).toEqual({
      de: '2026-01',
      ate: '2026-12',
    })
  })

  it('sem parâmetros, objeto vazio', () => {
    expect(corpoDoPedido('NENHUM', rascunho({ mes: '11/2026' }))).toEqual({})
  })

  it('o que não está no formato segue como foi digitado', () => {
    expect(corpoDoPedido('PERIODO', rascunho({ mes: 'novembro' }))).toEqual({ mes: 'novembro' })
    expect(corpoDoPedido('MESES', rascunho({ de: '2026', ate: '' }))).toEqual({ de: '2026', ate: '' })
  })

  it('as quatro formas conhecidas', () => {
    expect(FORMAS).toEqual(['PERIODO', 'PERIODO_E_PENDENTES', 'MESES', 'NENHUM'])
  })
})
