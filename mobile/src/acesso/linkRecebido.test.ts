import { descartarLinkRecebido, linkRecebido, receberDoSite } from './linkRecebido'

let mockEndereco: string | undefined
jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: mockEndereco, desenvolvimento: false }),
}))

beforeEach(() => {
  mockEndereco = 'https://clube.exemplo.org'
  descartarLinkRecebido()
})

describe('link do site recebido do Android', () => {
  it.each([
    ['https://clube.exemplo.org/convite/abc', 'convite'],
    ['https://CLUBE.exemplo.org/verificar/abc/', 'verificacao'],
    ['https://clube.exemplo.org/redefinir-senha/abc?utm=1', 'redefinicao'],
  ])('%s fica guardado até ser descartado', (link, tipo) => {
    expect(receberDoSite(link)).toBe(true)
    expect(linkRecebido()).toEqual({ tipo, token: 'abc' })
    descartarLinkRecebido()
    expect(linkRecebido()).toBeNull()
  })

  it.each([
    ['https://outro.org/convite/abc'],
    ['http://clube.exemplo.org/convite/abc'],
    ['https://clube.exemplo.org.outro.org/convite/abc'],
    ['https://clube.exemplo.org@outro.org/convite/abc'],
    ['https://outro.org@clube.exemplo.org/convite/abc'],
    ['https://clube.exemplo.org:8443/convite/abc'],
    ['https://clube.exemplo.org\\@outro.org/convite/abc'],
    ['https://clube.exemplo.org/x"https://clube.exemplo.org/convite/abc'],
    ['https://clube.exemplo.org/confirmar-email/abc'],
    ['https://clube.exemplo.org/cobrancas'],
  ])('%s não vai ao roteador nem fica guardado', (link) => {
    expect(receberDoSite(link)).toBe(true)
    expect(linkRecebido()).toBeNull()
  })

  it.each([['clubmanager://cobranca/1'], ['clubmanager:///'], ['/'], ['']])(
    '%j continua com o roteador',
    (link) => {
      expect(receberDoSite(link)).toBe(false)
    },
  )

  it('sem o endereço da API no build, nenhum link é aceito', () => {
    mockEndereco = undefined
    expect(receberDoSite('https://clube.exemplo.org/convite/abc')).toBe(true)
    expect(linkRecebido()).toBeNull()
  })
})
