// Os passos da release, na ordem: conferir, gerar o projeto nativo do zero, compilar e assinar, conferir o
// arquivo pronto. Qualquer desvio para o comando, e o arquivo só sai da pasta do build se tudo conferir.
const { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { dirname, join, resolve } = require('node:path')
const { createSecureContext } = require('node:tls')

const { lerEnderecoPublico } = require('../../plugins/endereco-publico')
const { ambientesDaRelease } = require('./ambiente')
const { conferirAssinatura, lerDoApksigner, lerDoKeytool } = require('./assinatura')
const { lerArgumentos, lerConfiguracao, validarRelease } = require('./configuracao')
const { conferirConteudo, conferirManifesto } = require('./manifesto')

class ErroDaRelease extends Error {}

function parar(erros, cabecalho) {
  throw new ErroDaRelease([cabecalho, ...erros.map((erro) => `- ${erro}`)].join('\n'))
}

const lerTexto = (caminho) => (existsSync(caminho) ? readFileSync(caminho, 'utf8') : null)

// Aberta aqui mesmo, sem passar a senha a outro programa: uma senha errada só apareceria no fim do build.
function abreAChave(arquivo, senha) {
  try {
    createSecureContext({ pfx: readFileSync(arquivo), passphrase: senha })
    return true
  } catch {
    return false
  }
}

function resumo({ app, valores, opcoes }) {
  return [
    ...(opcoes.ensaio ? ['ENSAIO: não distribua o arquivo.'] : []),
    `Endereço: ${valores.EXPO_PUBLIC_API_URL}`,
    `Versão: ${app.version} (código ${app.android.versionCode})`,
    `Formato: ${opcoes.formato}, ${opcoes.arquiteturas.join(' e ')}`,
    `Firebase: ${valores.GOOGLE_SERVICES_JSON ? `arquivo do ${app.android.package}` : 'sem push'}`,
    `Chave: ${valores.CM_ASSINATURA_ALIAS}`,
    '',
  ].join('\n')
}

async function montarRelease({
  linha,
  mobile,
  sessao,
  ferramentas,
  obterSenha,
  executar,
  escrever,
  abrir = abreAChave,
}) {
  const { opcoes, erros: daLinha } = lerArgumentos(linha)
  if (daLinha.length > 0) parar(daLinha, 'Release não iniciada:')
  const arquivo = resolve(opcoes.configuracao)
  const texto = lerTexto(arquivo)
  if (texto === null) parar(['O arquivo de configuração não foi achado.'], 'Release não iniciada:')
  const { valores, erros: doArquivo } = lerConfiguracao(texto)
  if (doArquivo.length > 0) parar(doArquivo, 'Release não iniciada:')

  const expo = join(mobile, 'node_modules', 'expo', 'bin', 'cli')
  const rodar = (nome, args, env, cwd = mobile) => executar(nome, args, { cwd, env, capturar: true })
  const mostrar = (nome, args, env, cwd = mobile) => executar(nome, args, { cwd, env, capturar: false })

  const semSenha = ambientesDaRelease(sessao, valores, '', ferramentas)
  const lido = rodar(process.execPath, [expo, 'config', '--json', '--type', 'public'], semSenha.geracao)
  if (lido.codigo !== 0) parar(['O app.config.ts não pôde ser lido. Rode npm ci.'], 'Release não iniciada:')
  const app = JSON.parse(lido.saida)
  const daConfiguracao = validarRelease({
    valores,
    ensaio: opcoes.ensaio,
    raiz: resolve(mobile, '..'),
    arquivo,
    pacote: app.android.package,
    versionCode: app.android.versionCode,
    ler: lerTexto,
  })
  if (daConfiguracao.length > 0) parar(daConfiguracao, 'Release não iniciada:')

  const nome = [
    ...(opcoes.ensaio ? ['ensaio'] : []),
    `club-manager-${app.version}-${app.android.versionCode}`,
    ...opcoes.arquiteturas,
  ].join('-')
  const pronto = join(dirname(arquivo), 'prontos', `${nome}.${opcoes.formato}`)
  if (existsSync(pronto)) {
    const aviso = 'Se já foi distribuído, suba o versionCode; se não, apague-o.'
    parar([`${pronto} já existe. ${aviso}`], 'Release não iniciada:')
  }

  escrever(resumo({ app, valores, opcoes }))
  const senha = await obterSenha()
  if (!abrir(valores.CM_ASSINATURA_ARQUIVO, senha)) {
    parar(['A senha não abre a chave.'], 'Release não iniciada:')
  }
  const ambientes = ambientesDaRelease(sessao, valores, senha, ferramentas)

  const android = join(mobile, 'android')
  const gerado = mostrar(
    process.execPath,
    [expo, 'prebuild', '--platform', 'android', '--clean', '--no-install'],
    ambientes.geracao,
  )
  if (gerado.codigo !== 0) parar(['O projeto nativo não foi gerado.'], 'Release interrompida:')
  const propriedades = lerTexto(join(android, 'gradle.properties')) ?? ''
  if (!/^android\.enableMinifyInReleaseBuilds=true\s*$/m.test(propriedades)) {
    parar(['A redução de código (R8) está desligada no projeto gerado.'], 'Release interrompida:')
  }

  const tarefa = opcoes.formato === 'apk' ? ':app:assembleRelease' : ':app:bundleRelease'
  // Sem o processo de fundo do Gradle, que continuaria vivo com a senha, e com pouca memória.
  const doGradle = [
    tarefa,
    `-PreactNativeArchitectures=${opcoes.arquiteturas.join(',')}`,
    '--no-daemon',
    '--max-workers=2',
    '-Dorg.gradle.parallel=false',
    '-Pkotlin.compiler.execution.strategy=in-process',
  ]
  const [programa, antes] =
    process.platform === 'win32'
      ? [process.env.ComSpec ?? 'cmd.exe', ['/d', '/s', '/c', '.\\gradlew.bat']]
      : ['./gradlew', []]
  if (mostrar(programa, [...antes, ...doGradle], ambientes.compilacao, android).codigo !== 0) {
    parar(['A compilação falhou: leia o erro acima.'], 'Release interrompida:')
  }

  const saidas = join(android, 'app', 'build', 'outputs')
  const doBuild =
    opcoes.formato === 'apk'
      ? join(saidas, 'apk', 'release', 'app-release.apk')
      : join(saidas, 'bundle', 'release', 'app-release.aab')
  const mapa = join(saidas, 'mapping', 'release', 'mapping.txt')
  if (!existsSync(doBuild) || !existsSync(mapa)) {
    parar(['O build não deixou o arquivo assinado e o mapa do R8.'], 'O arquivo NÃO pode ser distribuído:')
  }
  const conferir = opcoes.formato === 'apk' ? conferirApk : conferirAab
  const { erros, sha1, sha256 } = conferir({
    arquivo: doBuild,
    rodar: (nomeDoPrograma, args, cwd) => rodar(nomeDoPrograma, args, ambientes.conferencia, cwd),
    ferramentas,
    debug: join(android, 'app', 'debug.keystore'),
    esperado: {
      pacote: app.android.package,
      versionCode: app.android.versionCode,
      versionName: app.version,
      esquema: app.scheme,
      filtros: app.android.intentFilters ?? [],
      arquiteturas: opcoes.arquiteturas,
      host: lerEnderecoPublico(valores.EXPO_PUBLIC_API_URL).host,
      push: Boolean(valores.GOOGLE_SERVICES_JSON),
      sha256: valores.CM_ASSINATURA_SHA256,
    },
  })
  if (erros.length > 0) parar(erros, 'O arquivo NÃO pode ser distribuído:')

  mkdirSync(dirname(pronto), { recursive: true })
  copyFileSync(mapa, `${pronto}.mapping.txt`)
  copyFileSync(doBuild, pronto)
  escrever(`Pronto e conferido: ${pronto}\nSHA-1:   ${sha1}\nSHA-256: ${sha256}\n`)
  return pronto
}

function impressaoDeDepuracao({ rodar, ferramentas, debug }) {
  // A senha da chave de depuração é pública e igual em todo projeto do Android.
  const args = ['-J-Duser.language=en', '-list', '-v', '-keystore', debug, '-storepass', 'android']
  return lerDoKeytool(rodar(ferramentas.keytool, args).saida).sha256[0] ?? ''
}

function conferirApk({ arquivo, rodar, ferramentas, debug, esperado }) {
  const { java, jar, aapt2, apksigner } = ferramentas
  const verificada = rodar(java, ['-jar', apksigner, 'verify', '--print-certs', arquivo])
  const assinatura = conferirAssinatura({
    integro: verificada.codigo === 0,
    impressoes: lerDoApksigner(verificada.saida),
    esperada: esperado.sha256,
    depuracao: impressaoDeDepuracao({ rodar, ferramentas, debug }),
  })
  const manifesto = rodar(aapt2, ['dump', 'xmltree', '--file', 'AndroidManifest.xml', arquivo])
  const lista = rodar(jar, ['--list', '--file', arquivo])
  const pasta = mkdtempSync(join(tmpdir(), 'cm-release-'))
  try {
    const partes = ['assets/index.android.bundle', 'assets/app.config']
    rodar(jar, ['--extract', '--file', arquivo, ...partes], pasta)
    const [codigo, configuracao] = partes.map((parte) => {
      const extraida = join(pasta, parte)
      return existsSync(extraida) ? readFileSync(extraida) : null
    })
    return {
      ...assinatura,
      erros: [
        ...assinatura.erros,
        ...conferirManifesto(manifesto.codigo === 0 ? manifesto.saida : '', esperado),
        ...conferirConteudo({ lista: lista.saida.split(/\r?\n/), codigo, configuracao }, esperado),
      ],
    }
  } finally {
    rmSync(pasta, { recursive: true, force: true })
  }
}

// O manifesto do AAB tem outro formato: a conferência completa vale para o APK do mesmo código.
function conferirAab({ arquivo, rodar, ferramentas, debug, esperado }) {
  const { jarsigner, keytool } = ferramentas
  const verificada = rodar(jarsigner, ['-J-Duser.language=en', '-verify', arquivo])
  const certificado = rodar(keytool, ['-J-Duser.language=en', '-printcert', '-jarfile', arquivo])
  return conferirAssinatura({
    integro: verificada.codigo === 0 && /^jar verified\.\s*$/m.test(verificada.saida),
    impressoes: lerDoKeytool(certificado.saida),
    esperada: esperado.sha256,
    depuracao: impressaoDeDepuracao({ rodar, ferramentas, debug }),
  })
}

module.exports = { ErroDaRelease, montarRelease }
