// Cria a chave que assina as releases, perguntando a senha sem mostrá-la, e a configuração da release ao lado
// dela. Só as impressões públicas aparecem (ADR-029). Uso, na pasta mobile/:
//   node scripts/criar-chave.mjs --pasta <fora do repositório> --endereco https://… --env-local <.env.local>
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import chave from './release/chave.js'
import configuracao from './release/configuracao.js'
import ferramentas from './release/ferramentas.js'
import digitada from './release/senha.js'

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')

function executar(programa, args, env) {
  const { status, stdout, error } = spawnSync(programa, args, { env, stdio: ['ignore', 'pipe', 'ignore'] })
  return { codigo: error ? 1 : status, saida: stdout }
}

async function perguntarSenha() {
  const senha = await digitada.pedirSenha('Senha nova da chave (14 caracteres ou mais, sem acento): ')
  if (!digitada.senhaServe(senha)) throw new Error('A senha precisa de 14 caracteres ou mais, sem acento.')
  const repetida = await digitada.pedirSenha('Repita a senha: ')
  if (repetida !== senha) throw new Error('As duas senhas são diferentes.')
  return senha
}

async function principal() {
  const opcoes = chave.lerOpcoesDaChave(process.argv.slice(2))
  const pasta = resolve(opcoes.pasta)
  if (configuracao.estaDentro(RAIZ, pasta)) throw new Error('A chave precisa ficar fora do repositório.')
  const envLocal = resolve(opcoes.envLocal)
  const firebase =
    existsSync(envLocal) && configuracao.caminhoDoFirebase(readFileSync(envLocal, 'utf8'), dirname(envLocal))
  if (!firebase) throw new Error('O --env-local não existe ou não tem a linha GOOGLE_SERVICES_JSON.')
  const { keytool } = ferramentas.acharJava(process.env)
  const senha = await perguntarSenha()
  mkdirSync(pasta, { recursive: true })
  const criada = chave.criarChave({
    pasta,
    senha,
    endereco: opcoes.endereco,
    firebase,
    keytool,
    ambiente: process.env,
    executar,
  })
  process.stdout.write(
    `Chave: ${criada.arquivo}\nConfiguração: ${criada.configuracao}\n` +
      `SHA-1:   ${criada.sha1}\nSHA-256: ${criada.sha256}\n` +
      'Faça agora duas cópias da chave em lugares diferentes, com a senha guardada longe delas.\n',
  )
}

try {
  await principal()
} catch (erro) {
  process.stderr.write(`${erro.message}\n`)
  process.exitCode = 1
}
