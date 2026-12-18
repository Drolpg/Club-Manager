import { type ComprovanteEscolhido, parteDoComprovante } from '@/arquivos/comprovantes'

import { multipartDeDocumento } from './multipart'

// O FormData do ambiente de teste só guarda texto ou Blob: a parte do arquivo é trocada por um Blob, e o nome
// e o tipo que seguem no pedido real são conferidos nos testes de tela, pelo falso da API.
jest.mock('@/arquivos/comprovantes', () => ({
  ...jest.requireActual('@/arquivos/comprovantes'),
  parteDoComprovante: jest.fn(() => new Blob(['pdf'])),
}))

function partes(dados: FormData): Record<string, unknown> {
  const mapa: Record<string, unknown> = {}
  for (const [nome, valor] of dados.entries()) mapa[nome] = valor
  return mapa
}

const ARQUIVO: ComprovanteEscolhido = {
  uri: 'file:///cache/envios/estatuto.pdf',
  nome: 'estatuto.pdf',
  mime: 'application/pdf',
}

describe('corpo multipart dos documentos', () => {
  it('leva os campos de texto e a parte montada com o arquivo escolhido', () => {
    const corpo = partes(multipartDeDocumento({ titulo: 'Estatuto', categoria_id: 'c1' }, ARQUIVO))

    expect(corpo.titulo).toBe('Estatuto')
    expect(corpo.categoria_id).toBe('c1')
    expect(parteDoComprovante).toHaveBeenCalledWith(ARQUIVO)
    expect(corpo.arquivo).toBeInstanceOf(Blob)
  })

  it('deixa de fora o campo vazio, menos a descrição, que a API aceita vazia', () => {
    const campos = { titulo: 'Estatuto', descricao: '', categoria_id: '' }
    const corpo = partes(multipartDeDocumento(campos, ARQUIVO))

    expect(corpo).toHaveProperty('descricao', '')
    expect(corpo).not.toHaveProperty('categoria_id')
  })

  it('sem arquivo escolhido, leva só os campos', () => {
    const corpo = partes(multipartDeDocumento({ titulo: 'Estatuto' }, null))

    expect(corpo).toEqual({ titulo: 'Estatuto' })
  })
})
