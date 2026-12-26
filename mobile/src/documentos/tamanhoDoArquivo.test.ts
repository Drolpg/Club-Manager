import { tamanhoDoArquivo } from './tamanho'

describe('tamanho do arquivo mostrado nas versões', () => {
  it.each([
    [1, '1 KB'],
    [1024, '1 KB'],
    [870400, '850 KB'],
    [1048575, '1024 KB'],
    [1048576, '1,0 MB'],
    [1258292, '1,2 MB'],
    // O décimo é truncado, nunca arredondado: 1,09999… MB continua 1,0 MB.
    [1153433, '1,0 MB'],
    [5242880, '5,0 MB'],
  ])('%d bytes aparecem como %s', (bytes, texto) => {
    expect(tamanhoDoArquivo(bytes)).toBe(texto)
  })
})
