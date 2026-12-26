// O que a release recebe: a linha de comando e o arquivo de configuração, que fica fora do repositório. As
// mensagens dizem o que corrigir e nunca repetem um valor: pode ser uma senha digitada no lugar errado.
const { isAbsolute, relative, resolve } = require('node:path')

const { lerEnderecoPublico } = require('../../plugins/endereco-publico')

const NOMES = [
  'EXPO_PUBLIC_API_URL',
  'GOOGLE_SERVICES_JSON',
  'CM_ASSINATURA_ARQUIVO',
  'CM_ASSINATURA_ALIAS',
  'CM_ASSINATURA_SHA256',
]
const ARQUITETURAS = ['arm64-v8a', 'armeabi-v7a', 'x86_64', 'x86']
const RESERVADO = /(^|\.)(invalid|example|test|local|internal|example\.(com|net|org))$/
const IMPRESSAO = /^[0-9A-F]{2}(:[0-9A-F]{2}){31}$/i

function lerArgumentos(linha) {
  const opcoes = { configuracao: undefined, formato: 'apk', arquiteturas: ['arm64-v8a'], ensaio: false }
  const erros = []
  const resto = [...linha]
  while (resto.length > 0) {
    const nome = resto.shift()
    if (nome === '--ensaio') opcoes.ensaio = true
    else if (nome === '--configuracao') opcoes.configuracao = resto.shift()
    else if (nome === '--formato') opcoes.formato = resto.shift()
    else if (nome === '--arquiteturas') opcoes.arquiteturas = (resto.shift() ?? '').split(',')
    else {
      // Para no primeiro: o que vem depois pode ser o valor dele.
      const mostrado = /^--[a-z-]+$/.test(nome) ? nome : 'há um texto a mais na linha'
      return { opcoes, erros: [`Não conheço esta opção: ${mostrado}.`] }
    }
  }
  if (!opcoes.configuracao) erros.push('Diga o arquivo de configuração: --configuracao <caminho>.')
  if (!['apk', 'aab'].includes(opcoes.formato)) erros.push('O --formato é apk ou aab.')
  if (!opcoes.arquiteturas.every((nome) => ARQUITETURAS.includes(nome))) {
    erros.push(`As --arquiteturas são ${ARQUITETURAS.join(', ')}, separadas por vírgula e sem espaço.`)
  }
  return { opcoes, erros }
}

function lerConfiguracao(texto) {
  const valores = {}
  const erros = []
  texto
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .forEach((linha, indice) => {
      if (/^\s*(#|$)/.test(linha)) return
      const partes = /^\s*([A-Z0-9_]+)\s*=(.*)$/.exec(linha)
      const nome = partes?.[1]
      if (nome === 'CM_ASSINATURA_SENHA') {
        erros.push('A senha nunca fica no arquivo de configuração: apague a linha. O comando a pede.')
      } else if (!NOMES.includes(nome)) {
        const nomes = NOMES.join(', ')
        erros.push(`Configuração, linha ${indice + 1}: não conheço este nome. Os nomes são ${nomes}.`)
      } else if (nome in valores) {
        erros.push(`Configuração: ${nome} aparece duas vezes.`)
      } else {
        valores[nome] = partes[2].trim()
      }
    })
  return { valores, erros }
}

function textoDaConfiguracao(valores) {
  const linhas = NOMES.filter((nome) => valores[nome]).map((nome) => `${nome}=${valores[nome]}`)
  const aviso = '# Configuração da release do app. A senha da chave nunca vem aqui: o comando a pede.'
  return [aviso, ...linhas, ''].join('\n')
}

/** O caminho do arquivo do Firebase que o build de desenvolvimento já usa, lido do mobile/.env.local. */
function caminhoDoFirebase(texto, pasta) {
  const valor = /^[ \t]*GOOGLE_SERVICES_JSON[ \t]*=[ \t]*(.*?)[ \t\r]*$/m.exec(texto)?.[1]
  const caminho = valor?.replace(/^(["'])(.*)\1$/, '$2')
  return caminho ? resolve(pasta, caminho) : null
}

function estaDentro(raiz, caminho) {
  const daRaiz = relative(raiz, caminho)
  return !daRaiz.startsWith('..') && !isAbsolute(daRaiz)
}

function errosDoEndereco(endereco, ensaio) {
  if (!endereco) return ['EXPO_PUBLIC_API_URL: falta o endereço da API.']
  const publico = lerEnderecoPublico(endereco)
  if (!publico) {
    return [
      'EXPO_PUBLIC_API_URL precisa ser https:// e um domínio público, sem usuário, porta nem caminho.',
    ]
  }
  if (!ensaio && RESERVADO.test(publico.host)) {
    return ['EXPO_PUBLIC_API_URL usa um domínio reservado para testes: só vale com --ensaio.']
  }
  return []
}

function errosDoFirebase(caminho, { ensaio, ler, pacote }) {
  if (!caminho) return ensaio ? [] : ['GOOGLE_SERVICES_JSON: falta o caminho do arquivo do Firebase.']
  if (!isAbsolute(caminho)) return ['GOOGLE_SERVICES_JSON precisa do caminho completo.']
  const texto = ler(caminho)
  if (texto === null) return ['O arquivo do Firebase não foi achado: confira GOOGLE_SERVICES_JSON.']
  try {
    const clientes = JSON.parse(texto).client ?? []
    const doApp = clientes.some((c) => c.client_info?.android_client_info?.package_name === pacote)
    return doApp ? [] : [`O arquivo do Firebase não é do aplicativo ${pacote}.`]
  } catch {
    return ['O arquivo do Firebase não pôde ser lido: baixe-o de novo do painel do Firebase.']
  }
}

function errosDaChave(valores, { ler, raiz }) {
  const erros = []
  const caminho = valores.CM_ASSINATURA_ARQUIVO
  if (!caminho) erros.push('CM_ASSINATURA_ARQUIVO: falta o caminho da chave.')
  else if (!isAbsolute(caminho)) erros.push('CM_ASSINATURA_ARQUIVO precisa do caminho completo.')
  else if (estaDentro(raiz, caminho)) erros.push('A chave precisa ficar fora do repositório.')
  else if (ler(caminho) === null) erros.push('A chave não foi achada: confira CM_ASSINATURA_ARQUIVO.')
  if (!valores.CM_ASSINATURA_ALIAS) erros.push('CM_ASSINATURA_ALIAS: falta o nome da chave.')
  if (!valores.CM_ASSINATURA_SHA256) {
    erros.push('CM_ASSINATURA_SHA256: falta a impressão da chave, mostrada quando ela foi criada.')
  } else if (!IMPRESSAO.test(valores.CM_ASSINATURA_SHA256)) {
    erros.push('CM_ASSINATURA_SHA256 precisa dos 32 pares separados por dois-pontos.')
  }
  return erros
}

/** Tudo o que impede a release antes de gerar ou compilar. `ler` devolve o texto do arquivo, ou nulo. */
function validarRelease({ valores, ensaio, raiz, arquivo, pacote, versionCode, ler }) {
  const erros = []
  if (estaDentro(raiz, arquivo)) erros.push('O arquivo de configuração precisa ficar fora do repositório.')
  if (!Number.isInteger(versionCode) || versionCode < 1) {
    erros.push('O android.versionCode de mobile/app.config.ts precisa ser um inteiro positivo.')
  }
  return [
    ...erros,
    ...errosDoEndereco(valores.EXPO_PUBLIC_API_URL, ensaio),
    ...errosDoFirebase(valores.GOOGLE_SERVICES_JSON, { ensaio, ler, pacote }),
    ...errosDaChave(valores, { ler, raiz }),
  ]
}

module.exports = {
  caminhoDoFirebase,
  estaDentro,
  lerArgumentos,
  lerConfiguracao,
  textoDaConfiguracao,
  validarRelease,
}
