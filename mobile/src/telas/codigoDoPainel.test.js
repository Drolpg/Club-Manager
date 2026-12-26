// O painel e o perfil não convertem valor para número nem calculam com ele (RNF-16). Em JavaScript para não
// pedir os tipos do Node só por isto.
const { existsSync, readdirSync, readFileSync } = require('node:fs')
const { join } = require('node:path')

const RAIZ = join(__dirname, '..')
const CONTA = /\bNumber\(|parseFloat|parseInt|toFixed|\bMath\./

const arquivos = ['painel', 'perfil', 'relatorios']
  .map((pasta) => join(RAIZ, pasta))
  .filter((pasta) => existsSync(pasta))
  .flatMap((pasta) => readdirSync(pasta).map((nome) => join(pasta, nome)))
  .filter((caminho) => /\.tsx?$/.test(caminho) && !/\.test\.tsx?$/.test(caminho))

describe('código do painel e do perfil', () => {
  it('há arquivos a conferir', () => {
    expect(arquivos.length).toBeGreaterThan(0)
  })

  it('nenhum converte valor para número nem faz conta', () => {
    expect(arquivos.filter((caminho) => CONTA.test(readFileSync(caminho, 'utf8')))).toEqual([])
  })
})
