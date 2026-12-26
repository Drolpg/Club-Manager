// Em JavaScript, como o teste do contrato, para não pedir os tipos do Node só por este teste.
const { execFileSync } = require('node:child_process')
const { existsSync, mkdirSync, rmSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')

const RAIZ = join(__dirname, '..')
const PASTA_DO_TESTE = join(RAIZ, '.expo', 'rotas-tipadas-teste')
const TIPOS_GERADOS = join(RAIZ, '.expo', 'types', 'router.d.ts')

function rodarNode(argumentos) {
  try {
    const saida = execFileSync(process.execPath, argumentos, { cwd: RAIZ, encoding: 'utf8', stdio: 'pipe' })
    return { codigo: 0, saida }
  } catch (erro) {
    return { codigo: erro.status, saida: `${erro.stdout}${erro.stderr}` }
  }
}

// Os tipos de rota saem do comando do Expo, sem o servidor de desenvolvimento (ADR-025).
function garantirTiposGerados() {
  if (!existsSync(TIPOS_GERADOS)) {
    rodarNode([require.resolve('expo/bin/cli'), 'customize', 'tsconfig.json'])
  }
}

describe('rotas tipadas do Expo Router', () => {
  beforeAll(() => {
    garantirTiposGerados()
    mkdirSync(PASTA_DO_TESTE, { recursive: true })
  })

  afterAll(() => {
    rmSync(PASTA_DO_TESTE, { recursive: true, force: true })
  })

  it('liga as rotas tipadas na configuração do app', () => {
    const configuracao = require('../app.config').default()
    expect(configuracao.experiments.typedRoutes).toBe(true)
  })

  it('recusa no tsc um destino que não é rota do app, apontando o destino', () => {
    writeFileSync(
      join(PASTA_DO_TESTE, 'apoio.ts'),
      "import type { Href } from 'expo-router'\n\nexport const destino: Href = '/rota-que-nao-existe'\n",
    )
    writeFileSync(
      join(PASTA_DO_TESTE, 'tsconfig.json'),
      JSON.stringify({
        extends: '../../tsconfig.json',
        include: ['../types/**/*.ts', '../../expo-env.d.ts', './apoio.ts'],
        exclude: [],
      }),
    )
    const resultado = rodarNode([
      require.resolve('typescript/bin/tsc'),
      '--noEmit',
      '-p',
      join(PASTA_DO_TESTE, 'tsconfig.json'),
    ])
    expect(resultado.codigo).not.toBe(0)
    expect(resultado.saida).toContain('apoio.ts(3,14)')
    expect(resultado.saida).toContain('"/rota-que-nao-existe"')
  })
})
