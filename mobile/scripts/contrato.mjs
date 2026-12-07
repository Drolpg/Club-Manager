// Gera os tipos do app a partir do contrato versionado da API (ADR-025, RNF-18).
//   node scripts/contrato.mjs              grava src/api/esquema.ts
//   node scripts/contrato.mjs --conferir   falha se src/api/esquema.ts divergir do contrato
// --contrato <caminho> e --saida <caminho> trocam os arquivos (padrão: ../backend/openapi.yaml e o acima).
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import openapiTS, { astToString } from 'openapi-typescript'

const AQUI = dirname(fileURLToPath(import.meta.url))
const CABECALHO =
  '// Gerado por scripts/contrato.mjs a partir de backend/openapi.yaml. Nunca edite à mão:\n' +
  '// rode `npm run contrato` em mobile/.\n\n'

function opcao(nome, padrao) {
  const indice = process.argv.indexOf(nome)
  return indice === -1 ? padrao : resolve(process.argv[indice + 1])
}

const contrato = opcao('--contrato', join(AQUI, '..', '..', 'backend', 'openapi.yaml'))
const saida = opcao('--saida', join(AQUI, '..', 'src', 'api', 'esquema.ts'))
const conferir = process.argv.includes('--conferir')

const ast = await openapiTS(pathToFileURL(contrato))
const gerado = (CABECALHO + astToString(ast)).replace(/\r\n/g, '\n')

if (!conferir) {
  writeFileSync(saida, gerado)
  process.exit(0)
}

const versionado = existsSync(saida) ? readFileSync(saida, 'utf8') : null
if (versionado !== gerado) {
  process.stderr.write(
    'Os tipos do contrato em mobile/src/api/esquema.ts estão desatualizados. ' +
      'Rode `npm run contrato` em mobile/ e inclua o arquivo no commit.\n',
  )
  process.exit(1)
}
