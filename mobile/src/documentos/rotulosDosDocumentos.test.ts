import {
  origemDoDocumento,
  textoDaSituacaoDaVersao,
  textoDaSituacaoDoDocumento,
  textoDoTipo,
} from './rotulos'

describe('rótulos dos documentos', () => {
  it('traduz o tipo e as situações, e um código desconhecido aparece como veio', () => {
    expect(textoDoTipo('ATA')).toBe('Ata')
    expect(textoDoTipo('DOCUMENTO')).toBe('Documento')
    expect(textoDoTipo('OUTRO')).toBe('OUTRO')
    expect(textoDaSituacaoDoDocumento('ARQUIVADO')).toBe('Arquivado')
    expect(textoDaSituacaoDoDocumento('VIGENTE')).toBe('Vigente')
    expect(textoDaSituacaoDoDocumento('NOVA')).toBe('NOVA')
    expect(textoDaSituacaoDaVersao('SUBSTITUIDA')).toBe('Substituída')
    expect(textoDaSituacaoDaVersao('VIGENTE')).toBe('Vigente')
    expect(textoDaSituacaoDaVersao('NOVA')).toBe('NOVA')
  })

  it('a origem é a categoria, a reunião da ata ou nada', () => {
    const categoria = { id: 'c', nome: 'Institucional' }

    expect(origemDoDocumento({ categoria, data_da_reuniao: null })).toBe('Institucional')
    const ata = { categoria: null, data_da_reuniao: '2026-12-12' }
    expect(origemDoDocumento(ata)).toBe('reunião de 12/12/2026')
    expect(origemDoDocumento({ categoria: null, data_da_reuniao: null })).toBe('')
  })
})
