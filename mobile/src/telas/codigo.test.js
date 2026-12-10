// Conferências que leem os arquivos do app. Em JavaScript para não pedir os tipos do Node só por elas.
const { readdirSync, readFileSync, statSync } = require('node:fs')
const { join, relative } = require('node:path')

const RAIZ = join(__dirname, '..')
// Códigos de permissão do catálogo têm a forma "modulo.acao" (por exemplo, "marca.gerenciar").
const MODULOS = [
  'acesso',
  'permissoes',
  'auditoria',
  'notificacoes',
  'aprovacoes',
  'financeiro',
  'eventos',
  'comunicacao',
  'marca',
  'relatorios',
].join('|')
const PROIBIDO = new RegExp(String.raw`\btem_cargo\b|\.admin\b|['"](${MODULOS})\.[a-z_]+['"]`)

function arquivosDoApp(pasta) {
  return readdirSync(pasta).flatMap((nome) => {
    const caminho = join(pasta, nome)
    if (statSync(caminho).isDirectory()) return arquivosDoApp(caminho)
    return /\.tsx?$/.test(nome) && !/\.test\.tsx?$/.test(nome) ? [caminho] : []
  })
}

describe('código do app', () => {
  it('não declara armazenamento comum entre as dependências', () => {
    const pacote = JSON.parse(readFileSync(join(RAIZ, '..', 'package.json'), 'utf8'))
    const todas = Object.keys({ ...pacote.dependencies, ...pacote.devDependencies })
    expect(todas.filter((nome) => /async-storage|mmkv|sqlite/i.test(nome))).toEqual([])
  })

  it('nenhuma tela decide por cargo, papel de admin ou código de permissão', () => {
    const achados = arquivosDoApp(RAIZ)
      .filter((caminho) => !caminho.endsWith(join('api', 'esquema.ts')))
      .filter((caminho) => !caminho.endsWith(join('financeiro', 'tiposDeDecisao.ts')))
      .filter((caminho) => !caminho.includes(join('src', 'test')))
      .filter((caminho) => PROIBIDO.test(readFileSync(caminho, 'utf8')))
      .map((caminho) => relative(RAIZ, caminho))
    expect(achados).toEqual([])
  })
})
