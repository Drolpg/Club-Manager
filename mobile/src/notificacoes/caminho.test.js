// Confere nos arquivos do app que nenhuma tela navega pelo caminho do site: o destino de cada tipo de item é
// decidido só em src/notificacoes/destino.ts (RF-160). Em JavaScript para não pedir os tipos do Node.
const { readdirSync, readFileSync, statSync } = require('node:fs')
const { join, relative } = require('node:path')

const RAIZ = join(__dirname, '..')
// O campo lido de um objeto (`item.caminho`) ou tirado dele por desestruturação (`{ caminho } = item`).
const USO = /\.caminho\b|\{[^}]*\bcaminho\b[^}]*\}\s*=/

function arquivosDoApp(pasta) {
  return readdirSync(pasta).flatMap((nome) => {
    const caminho = join(pasta, nome)
    if (statSync(caminho).isDirectory()) return nome === 'test' ? [] : arquivosDoApp(caminho)
    return /\.tsx?$/.test(nome) && !/\.test\.tsx?$/.test(nome) && nome !== 'esquema.ts' ? [caminho] : []
  })
}

describe('destino das notificações', () => {
  it('nenhuma tela usa o caminho do site para navegar', () => {
    const usos = arquivosDoApp(RAIZ)
      .filter((caminho) => USO.test(readFileSync(caminho, 'utf8')))
      .map((caminho) => relative(RAIZ, caminho))
    expect(usos).toEqual([])
  })

  it('a busca acha um uso do caminho e ignora a palavra num texto', () => {
    expect(USO.test('router.push(notificacao.caminho)')).toBe(true)
    expect(USO.test('const { caminho } = item')).toBe(true)
    expect(USO.test('nada de caminho, consulta ou fragmento')).toBe(false)
  })
})
