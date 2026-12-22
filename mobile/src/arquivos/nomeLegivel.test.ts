import { eNomeGerado, nomeLegivelDoAnexo } from './nomeLegivel'

describe('nome legível dos anexos', () => {
  it.each([
    'eeaf278b-4c2a-4d1b-8a09-1234567890ab.jpg',
    'EEAF278B-4C2A-4D1B-8A09-1234567890AB.PNG',
    'eeaf278b-4c2a-4d1b-8a09-1234567890ab',
    'file:///cache/camera/eeaf278b-4c2a-4d1b-8a09-1234567890ab.jpg',
    '0123456789abcdef01234567.jpg',
    'a1b2c3d4e5f60718293a4b5c6d7e8f90.jpeg',
    '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef.pdf',
    '',
    '   ',
    null,
    undefined,
  ])('reconhece %p como nome gerado ou vazio', (valor) => {
    expect(eNomeGerado(valor)).toBe(true)
    expect(nomeLegivelDoAnexo(valor)).toBeNull()
  })

  it.each([
    ['a.jpg', 'a.jpg'],
    ['comprovante.jpg', 'comprovante.jpg'],
    ['foto.jpg', 'foto.jpg'],
    ['ted.pdf', 'ted.pdf'],
    ['nota.pdf', 'nota.pdf'],
    ['cotacao.pdf', 'cotacao.pdf'],
    ['estatuto.pdf', 'estatuto.pdf'],
    ['estatuto-v1.pdf', 'estatuto-v1.pdf'],
    ['cafe.jpg', 'cafe.jpg'],
    ['deadbeef.png', 'deadbeef.png'],
    ['  recibo.pdf  ', 'recibo.pdf'],
  ])('preserva nome legível %p como %p', (entrada, esperado) => {
    expect(eNomeGerado(entrada)).toBe(false)
    expect(nomeLegivelDoAnexo(entrada)).toBe(esperado)
  })
})
