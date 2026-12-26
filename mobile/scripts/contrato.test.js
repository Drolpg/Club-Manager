// Em JavaScript para não pedir os tipos do Node só por este teste.
const { execFileSync } = require('node:child_process')
const { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')

const SCRIPT = join(__dirname, 'contrato.mjs')
const CONTRATO = join(__dirname, '..', '..', 'backend', 'openapi.yaml')

function rodar(args) {
  try {
    const saida = execFileSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', stdio: 'pipe' })
    return { codigo: 0, saida }
  } catch (erro) {
    return { codigo: erro.status, saida: `${erro.stdout}${erro.stderr}` }
  }
}

describe('tipos gerados do contrato', () => {
  let pasta

  beforeAll(() => {
    pasta = mkdtempSync(join(tmpdir(), 'contrato-'))
  })

  afterAll(() => {
    rmSync(pasta, { recursive: true, force: true })
  })

  it('gera os tipos a partir do contrato e a conferência passa com o arquivo recém-gerado', () => {
    const tipos = join(pasta, 'esquema.ts')
    expect(rodar(['--contrato', CONTRATO, '--saida', tipos]).codigo).toBe(0)
    expect(readFileSync(tipos, 'utf8')).toContain('"/api/v1/acesso/app/sessao/"')
    expect(readFileSync(tipos, 'utf8')).not.toContain('\r\n')
    expect(rodar(['--conferir', '--contrato', CONTRATO, '--saida', tipos]).codigo).toBe(0)
  })

  it('falha e diz o comando quando os tipos divergem do contrato', () => {
    const tipos = join(pasta, 'divergente.ts')
    writeFileSync(tipos, '// tipos antigos\n')
    const { codigo, saida } = rodar(['--conferir', '--contrato', CONTRATO, '--saida', tipos])
    expect(codigo).toBe(1)
    expect(saida).toContain('estão desatualizados. Rode `npm run contrato` em mobile/')
  })

  it('falha quando o arquivo dos tipos não existe', () => {
    const { codigo } = rodar(['--conferir', '--contrato', CONTRATO, '--saida', join(pasta, 'ausente.ts')])
    expect(codigo).toBe(1)
  })

  it('confere contra uma cópia alterada do contrato sem tocar no original', () => {
    const copia = join(pasta, 'openapi.yaml')
    copyFileSync(CONTRATO, copia)
    writeFileSync(copia, readFileSync(copia, 'utf8').replace('nome_de_usuario:', 'nome_de_usuario_x:'))
    const tipos = join(pasta, 'original.ts')
    rodar(['--contrato', CONTRATO, '--saida', tipos])
    expect(rodar(['--conferir', '--contrato', copia, '--saida', tipos]).codigo).toBe(1)
  })
})
