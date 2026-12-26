import { lerEnderecoPublico } from './endereco-publico'

describe('endereço público do build', () => {
  it.each([
    ['https://clube.exemplo.org', 'clube.exemplo.org'],
    ['https://clube.exemplo.org/', 'clube.exemplo.org'],
    ['https://Clube-Um.Exemplo.org', 'clube-um.exemplo.org'],
    ['https://app.example.invalid', 'app.example.invalid'],
  ])('aceita %s', (endereco, host) => {
    expect(lerEnderecoPublico(endereco)).toEqual({ host })
  })

  it.each([
    undefined,
    '',
    'http://clube.exemplo.org',
    'HTTPS://clube.exemplo.org',
    'https://pessoa@clube.exemplo.org',
    'https://clube.exemplo.org:8443',
    'https://clube.exemplo.org/api',
    'https://clube.exemplo.org?a=1',
    'https://clube.exemplo.org#a',
    ' https://clube.exemplo.org',
    'https://clube.exemplo.org\n',
    'https://localhost',
    'https://api.localhost',
    'https://servidor',
    'https://192.168.0.10',
    'https://127.1',
    'https://127.0x1',
    'https://[::1]',
    'https://clube..org',
    'https://.exemplo.org',
    'https://exemplo.org.',
    'https://-clube.exemplo.org',
    'https://clube-.exemplo.org',
    'https://clube_um.exemplo.org',
    'https://clúbe.exemplo.org',
  ])('recusa %j', (endereco) => {
    expect(lerEnderecoPublico(endereco)).toBeNull()
  })
})
