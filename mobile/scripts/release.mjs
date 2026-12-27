// Monta e confere a release do app Android (ADR-029, RNF-22). Uso, na pasta mobile/, no PowerShell:
//   node scripts/release.mjs --configuracao <release.conf> [--formato apk|aab] [--arquiteturas …] [--ensaio]
// No Git Bash, ponha `winpty` na frente, para a senha ser perguntada sem aparecer.
import { spawnSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import achar from './release/ferramentas.js'
import montagem from './release/montar.js'
import digitada from './release/senha.js'

const MOBILE = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function executar(programa, args, { cwd, env, capturar }) {
  const { status, stdout, error } = spawnSync(programa, args, {
    cwd,
    env,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: capturar ? ['ignore', 'pipe', 'ignore'] : ['ignore', 'inherit', 'inherit'],
  })
  return { codigo: error ? 1 : status, saida: stdout ?? '' }
}

try {
  await montagem.montarRelease({
    linha: process.argv.slice(2),
    mobile: MOBILE,
    sessao: process.env,
    ferramentas: { ...achar.acharJava(process.env), ...achar.acharSdk(process.env) },
    obterSenha: async () => process.env.CM_ASSINATURA_SENHA || digitada.pedirSenha('Senha da chave: '),
    executar,
    escrever: (texto) => process.stdout.write(texto),
  })
} catch (erro) {
  process.stderr.write(`${erro.message}\n`)
  process.exitCode = 1
}
