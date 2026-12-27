// Confere o aplicativo pronto, e não o projeto gerado: as bibliotecas acrescentam itens ao manifesto depois.
const { permissoesDaRelease } = require('./permissoes')

/** Lê a árvore do `aapt2 dump xmltree`: cada elemento com o nome, os atributos sem prefixo e os filhos. */
function lerArvore(saida) {
  const raiz = { nome: '', atributos: {}, filhos: [] }
  const pilha = [{ recuo: -1, elemento: raiz }]
  for (const linha of saida.split(/\r?\n/)) {
    const elemento = /^( *)E: ([\w.-]+)/.exec(linha)
    if (elemento) {
      const recuo = elemento[1].length
      while (pilha.at(-1).recuo >= recuo) pilha.pop()
      const novo = { nome: elemento[2], atributos: {}, filhos: [] }
      pilha.at(-1).elemento.filhos.push(novo)
      pilha.push({ recuo, elemento: novo })
      continue
    }
    const atributo = /^ *A: (?:http[^ =]*:)?([\w-]+)(?:\(0x[0-9a-f]+\))?=(.*)$/.exec(linha)
    if (!atributo) continue
    const valor = /^"(.*)" \(Raw: ".*"\)$/.exec(atributo[2])?.[1] ?? atributo[2]
    pilha.at(-1).elemento.atributos[atributo[1]] = valor
  }
  return raiz
}

function todos(elemento, nome) {
  return elemento.filhos.flatMap((filho) => [...(filho.nome === nome ? [filho] : []), ...todos(filho, nome)])
}

// O valor de `fontScale` em ActivityInfo: o manifesto pronto guarda a soma dos valores.
const FONT_SCALE = 0x40000000

// O servidor e o caminho de um link, com o que mais o elemento tiver: outra forma de caminho abre mais do site.
function descreverLink({ scheme, host = '', pathPrefix = '', ...resto }) {
  const outros = Object.entries(resto).map(([nome, valor]) => `${nome} ${valor}`)
  return `${scheme}://${host}${pathPrefix}${outros.length > 0 ? ` (${outros.join(', ')})` : ''}`
}

function errosDosLinks(principal, esperado) {
  const filtros = todos(principal, 'intent-filter').map((filtro) => ({
    verificado: filtro.atributos.autoVerify === 'true',
    dados: todos(filtro, 'data').map(({ atributos }) => atributos),
  }))
  const certos = (esperado.filtros ?? []).flatMap(({ data }) => data).map(descreverLink)
  const conhecidos = [esperado.esquema, ...(certos.length > 0 ? ['https'] : [])]
  const esquemas = filtros.flatMap(({ dados }) => dados).map(({ scheme }) => scheme)
  const sobrando = [...new Set(esquemas.filter((esquema) => esquema && !conhecidos.includes(esquema)))]
  const erros = [
    ...(esquemas.includes(esperado.esquema) ? [] : [`Falta o esquema ${esperado.esquema}.`]),
    ...sobrando.map((esquema) => `Esquema inesperado: ${esquema}.`),
  ]
  if (certos.length === 0) return erros
  const doSite = filtros.filter(({ dados }) => dados.some(({ scheme }) => scheme === 'https'))
  const achados = doSite.flatMap(({ dados }) => dados).map(descreverLink)
  return [
    ...erros,
    ...achados.filter((link) => !certos.includes(link)).map((link) => `Link inesperado: ${link}.`),
    ...certos.filter((link) => !achados.includes(link)).map((link) => `Falta o link ${link}.`),
    ...(doSite.every(({ verificado }) => verificado)
      ? []
      : ['Os links do site estão sem a verificação do Android.']),
  ]
}

function conferirManifesto(saida, esperado) {
  const manifesto = lerArvore(saida).filhos.find(({ nome }) => nome === 'manifest')
  const aplicacao = manifesto?.filhos.find(({ nome }) => nome === 'application')
  if (!aplicacao) return ['O manifesto não pôde ser lido.']
  const erros = []
  const igual = (oQue, achado, certo) => {
    if (achado !== String(certo)) erros.push(`${oQue}: esperava ${certo} e achei ${achado ?? 'nada'}.`)
  }
  igual('Pacote', manifesto.atributos.package, esperado.pacote)
  igual('Código da versão', manifesto.atributos.versionCode, esperado.versionCode)
  igual('Nome da versão', manifesto.atributos.versionName, esperado.versionName)

  const { debuggable, testOnly, allowBackup } = aplicacao.atributos
  const { usesCleartextTraffic, networkSecurityConfig } = aplicacao.atributos
  const desligado = (valor) => valor === undefined || valor === 'false'
  if (!desligado(debuggable)) erros.push('O aplicativo está depurável.')
  if (!desligado(testOnly)) erros.push('O aplicativo está marcado como só de teste.')
  if (allowBackup !== 'false') erros.push('O backup do Android está ligado (allowBackup).')
  if (!desligado(usesCleartextTraffic)) erros.push('O tráfego sem TLS está liberado (usesCleartextTraffic).')
  if (networkSecurityConfig !== undefined) erros.push('Um networkSecurityConfig pode liberar tráfego.')

  const pedidas = manifesto.filhos
    .filter(({ nome }) => nome.startsWith('uses-permission'))
    .map(({ atributos }) => atributos.name)
  const certas = permissoesDaRelease(esperado.pacote)
  erros.push(
    ...pedidas.filter((nome) => !certas.includes(nome)).map((nome) => `Permissão a mais: ${nome}.`),
    ...certas.filter((nome) => !pedidas.includes(nome)).map((nome) => `Permissão que falta: ${nome}.`),
  )

  const telas = todos(aplicacao, 'activity')
  const principal = telas.find(({ atributos }) => atributos.name === `${esperado.pacote}.MainActivity`)
  if (!principal) return [...erros, 'Falta a MainActivity.']
  erros.push(...errosDosLinks(principal, esperado))
  if ((Number(principal.atributos.configChanges ?? 0) & FONT_SCALE) === 0) {
    erros.push('A MainActivity perdeu o fontScale: mudar a letra apagaria o que foi digitado.')
  }
  if (telas.some(({ atributos }) => /devlauncher|devmenu/i.test(atributos.name ?? ''))) {
    erros.push('O aplicativo traz telas do cliente de desenvolvimento.')
  }
  return erros
}

/** O que o manifesto não diz: as arquiteturas, o endereço embutido no JavaScript e os avisos. */
function conferirConteudo({ lista, codigo, configuracao }, esperado) {
  const erros = []
  const achadas = [...new Set(lista.flatMap((nome) => /^lib\/([^/]+)\//.exec(nome)?.[1] ?? []))].sort()
  if (achadas.join() !== [...esperado.arquiteturas].sort().join()) {
    const certas = esperado.arquiteturas.join(', ')
    erros.push(`Arquiteturas: esperava ${certas} e achei ${achadas.join(', ') || 'nada'}.`)
  }
  if (!codigo) erros.push('O JavaScript não foi embutido.')
  else if (!codigo.includes(`https://${esperado.host}`)) erros.push('Falta o endereço da API no JavaScript.')
  let push = null
  try {
    push = JSON.parse(configuracao.toString('utf8')).extra?.pushDisponivel
  } catch {
    // Fica nulo, e o erro abaixo conta.
  }
  if (push !== esperado.push) erros.push(`Avisos (push): esperava ${esperado.push} e achei ${push}.`)
  return erros
}

module.exports = { conferirConteudo, conferirManifesto, lerArvore }
