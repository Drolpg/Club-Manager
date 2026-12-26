import { comCmakeDir } from './local-properties'

describe('plugin do CMake do SDK', () => {
  it('acrescenta o cmake.dir com barras normais', () => {
    expect(comCmakeDir('', String.raw`C:\Sdk\cmake\4.1.2`)).toBe('cmake.dir=C:/Sdk/cmake/4.1.2\n')
  })

  it('troca um cmake.dir que já existia e mantém as outras linhas', () => {
    const atual = 'sdk.dir=C:/Sdk\ncmake.dir=C:/Sdk/cmake/3.22.1\n'
    expect(comCmakeDir(atual, '/opt/cmake')).toBe('sdk.dir=C:/Sdk\ncmake.dir=/opt/cmake\n')
  })

  it('sem a variável de ambiente, não muda nada', () => {
    expect(comCmakeDir('sdk.dir=C:/Sdk\n', undefined)).toBe('sdk.dir=C:/Sdk\n')
    expect(comCmakeDir('', '')).toBe('')
  })
})
