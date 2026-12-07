import { ENDERECO_DO_DESENVOLVIMENTO, validarConfiguracao } from './configuracao'

describe('configuração do endereço da API', () => {
  it.each([
    ['http://localhost:8000', true, 'http://localhost:8000'],
    ['http://192.168.0.10:8080/', true, 'http://192.168.0.10:8080'],
    ['https://api.exemplo.org', false, 'https://api.exemplo.org'],
    ['https://api.exemplo.org', true, 'https://api.exemplo.org'],
  ])('aceita %s (desenvolvimento: %s)', (endereco, desenvolvimento, esperado) => {
    expect(validarConfiguracao({ endereco, desenvolvimento })).toEqual({ valida: true, endereco: esperado })
  })

  it.each([
    ['http://api.exemplo.org', false],
    ['ftp://api.exemplo.org', true],
    ['api.exemplo.org', true],
    ['https://api.exemplo.org/api/v1', true],
    ['https://api.exemplo.org?x=1', true],
    ['', false],
    [undefined, false],
  ])('recusa %s (desenvolvimento: %s)', (endereco, desenvolvimento) => {
    expect(validarConfiguracao({ endereco, desenvolvimento })).toEqual({ valida: false })
  })

  it('usa o endereço do desenvolvimento só quando não há endereço e o pacote é de desenvolvimento', () => {
    expect(ENDERECO_DO_DESENVOLVIMENTO).toBe('http://localhost:8000')
    expect(validarConfiguracao({ endereco: undefined, desenvolvimento: true })).toEqual({
      valida: true,
      endereco: 'http://localhost:8000',
    })
    expect(validarConfiguracao({ endereco: '', desenvolvimento: true })).toEqual({
      valida: true,
      endereco: 'http://localhost:8000',
    })
  })
})
