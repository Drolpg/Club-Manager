// Conferências que leem os arquivos do app: nada vai para a galeria, e só o módulo de anexos entrega um
// arquivo ao visualizador do sistema, porque é ele que confere se a sessão acabou (RNF-17, ADR-025). Em
// JavaScript para não pedir os tipos do Node só por elas.
const { readdirSync, readFileSync, statSync } = require('node:fs')
const { join, relative, sep } = require('node:path')

const RAIZ = join(__dirname, '..')

function arquivosDoApp(pasta) {
  return readdirSync(pasta).flatMap((nome) => {
    const caminho = join(pasta, nome)
    if (statSync(caminho).isDirectory()) return arquivosDoApp(caminho)
    return /\.tsx?$/.test(nome) && !/\.test\.tsx?$/.test(nome) ? [caminho] : []
  })
}

describe('arquivos no aparelho', () => {
  it('não declara biblioteca de mídia entre as dependências', () => {
    const pacote = JSON.parse(readFileSync(join(RAIZ, '..', 'package.json'), 'utf8'))
    const todas = Object.keys({ ...pacote.dependencies, ...pacote.devDependencies })
    expect(todas.filter((nome) => /media-library|camera-?roll/i.test(nome))).toEqual([])
  })

  it('só o módulo de anexos chama o visualizador', () => {
    const chamam = arquivosDoApp(RAIZ)
      .filter((caminho) => !caminho.startsWith(join(RAIZ, 'test') + sep))
      .filter((caminho) => /\.(canPreview|preview)\(/.test(readFileSync(caminho, 'utf8')))
      .map((caminho) => relative(RAIZ, caminho).split(sep).join('/'))
    expect(chamam).toEqual(['arquivos/anexos.ts'])
  })
})
