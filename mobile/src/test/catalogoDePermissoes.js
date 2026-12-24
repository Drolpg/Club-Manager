// Lê os códigos do catálogo de permissões onde a API os declara: as chamadas de `registrar_permissao`.
// O contrato não traz os códigos. Uma declaração escrita de um jeito que este leitor não conhece é erro,
// nunca é ignorada: sem isso, um código novo ficaria de fora da conferência sem ninguém saber.
const { readdirSync, readFileSync } = require('node:fs')
const { join, relative } = require('node:path')

const FORA = ['tests', 'migrations', '__pycache__']
const CODIGO = String.raw`[a-z][a-z_]*(?:\.[a-z][a-z_]*)+`
// A chamada, e não a definição da função nem a menção a ela entre crases.
const CHAMADA = /(?<!def |`)\bregistrar_permissao\(\s*([^,\s)]+)/g

function arquivosPython(pasta) {
  return readdirSync(pasta, { withFileTypes: true }).flatMap((item) => {
    const caminho = join(pasta, item.name)
    if (FORA.includes(item.name) || item.name.startsWith('.')) return []
    if (item.isDirectory()) return arquivosPython(caminho)
    return item.name.endsWith('.py') ? [caminho] : []
  })
}

const ler = (caminho) => readFileSync(caminho, 'utf8').replaceAll('\r\n', '\n')

function valorDaConstante(backend, texto, nome) {
  const local = texto.match(new RegExp(`^${nome}(?:: [^=]+)? = "(${CODIGO})"$`, 'm'))
  if (local) return local[1]
  for (const [, modulo, nomes] of texto.matchAll(/^from ([\w.]+) import (\([^)]*\)|.*)$/gm)) {
    if (!new RegExp(String.raw`\b${nome}\b`).test(nomes)) continue
    return valorDaConstante(backend, ler(`${join(backend, ...modulo.split('.'))}.py`), nome)
  }
  return undefined
}

// O primeiro valor de cada item de `PERMISSOES`. O formatador do backend fixa o recuo em quatro espaços.
function nomesDaLista(texto) {
  const lista = texto.match(/^PERMISSOES\b[^=\n]*= \(\n([\s\S]*?)^\)$/m)
  if (!lista || !/^ +for codigo, nome, descricao in PERMISSOES:$/m.test(texto)) return [undefined]
  const itens = lista[1].split(/^ {4}(?=[^ )])/m).filter((item) => item.trim())
  return itens.map((item) => item.match(/^\(\s*([^,\s]+),/)?.[1])
}

function lerCatalogo(backend) {
  const codigos = arquivosPython(backend).flatMap((caminho) => {
    const texto = ler(caminho)
    return [...texto.matchAll(CHAMADA)].flatMap(([, argumento]) => {
      const nomes = argumento === 'codigo' ? nomesDaLista(texto) : [argumento]
      return nomes.map((nome = '') => {
        const literal = nome.match(new RegExp(`^"(${CODIGO})"$`))?.[1]
        const codigo = literal ?? (/^\w+$/.test(nome) ? valorDaConstante(backend, texto, nome) : undefined)
        if (codigo) return codigo
        throw new Error(`Permissão declarada de forma desconhecida em ${relative(backend, caminho)}: ${nome}`)
      })
    })
  })
  return [...new Set(codigos)].sort()
}

module.exports = { lerCatalogo }
