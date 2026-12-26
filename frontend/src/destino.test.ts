import { describe, expect, it } from 'vitest'
import { destinoInterno } from './destino'

describe('destino depois de entrar', () => {
  it.each([
    '/saidas/s-1',
    '/entradas?entrada=0c1f2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b',
    '/cobrancas?situacao=PAGA&busca=a%2Fb',
    '/cobrancas?busca=http%3A%2F%2Foutro.example',
    '/eventos#presencas',
    '/convites-antigos',
  ])('aceita o caminho do site: %s', (caminho) => {
    expect(destinoInterno(caminho)).toBe(caminho)
  })

  it.each([
    // Outro site.
    '//outro.example',
    '///outro.example',
    '//outro.example/saidas',
    'https://outro.example/',
    'http:outro.example',
    'outro.example',
    // O navegador lê a barra invertida como barra.
    '/\\outro.example',
    '\\\\outro.example',
    '/saidas\\..\\outro',
    // Escapado, ou com o que o navegador descarta antes de ler o endereço.
    '/%2Foutro.example',
    '/%2f%2foutro.example',
    '/%5Coutro.example',
    '/\t/outro.example',
    '/\n/outro.example',
    '\t//outro.example',
    ' //outro.example',
    ' /saidas',
    // Os pontos somem na leitura, e sobra "//".
    '/.//outro.example',
    '/saidas/..//outro.example',
    '/%2e//outro.example',
    // Esquema.
    'javascript:alert(1)',
    ' javascript:alert(1)',
    'java\nscript:alert(1)',
    'data:text/html,oi',
    // Escape malformado.
    '/%',
    '/%E0%A4%A',
    '',
    'saidas',
    '?a=1',
  ])('recusa %j', (endereco) => {
    expect(destinoInterno(endereco)).toBe('/')
  })

  it.each([
    '/entrar',
    '/entrar/',
    '/ENTRAR?x=1',
    '/%65ntrar',
    '/saidas/../entrar',
    '/convite/abc',
    '/verificar/abc',
    '/recuperar-senha',
    '/redefinir-senha/abc',
  ])('recusa o caminho de acesso %s', (caminho) => {
    expect(destinoInterno(caminho)).toBe('/')
  })

  it.each([undefined, null, 7, {}, ['/saidas'], { toString: () => '/saidas' }])(
    'recusa o que não é texto: %j',
    (valor) => {
      expect(destinoInterno(valor)).toBe('/')
    },
  )
})
