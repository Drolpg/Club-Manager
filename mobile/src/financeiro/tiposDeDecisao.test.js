// Garante que tiposDeDecisao.ts contenha apenas o mapa fechado dos 9 tipos de decisão do financeiro (RN-011).
const { readFileSync } = require('node:fs')
const { join } = require('node:path')

const ARQUIVO = join(__dirname, 'tiposDeDecisao.ts')
const TIPOS_ESPERADOS = new Set([
  'financeiro.pagamento_validar',
  'financeiro.pagamento_rejeitar',
  'financeiro.cobranca_cancelar',
  'financeiro.questionamento_decidir',
  'financeiro.divida_decidir',
  'financeiro.estornar',
  'financeiro.entrada_validar',
  'financeiro.entrada_rejeitar',
  'financeiro.prestacao_devolver',
])

describe('tiposDeDecisao.ts', () => {
  it('contém apenas os 9 códigos de tipo de decisão do financeiro, sem lógica nem permissões', () => {
    const conteudo = readFileSync(ARQUIVO, 'utf8')
    expect(conteudo).not.toMatch(/\bimport\b|\brequire\s*\(/)
    expect(conteudo).not.toMatch(/\bfunction\b|=>/)
    expect(conteudo).not.toMatch(/\btem_cargo\b|\.admin\b/)

    const literais = [...conteudo.matchAll(/['"]([^'"]+)['"]/g)].map((m) => m[1])
    expect(literais.length).toBeGreaterThanOrEqual(TIPOS_ESPERADOS.size)
    for (const literal of literais) {
      expect(TIPOS_ESPERADOS.has(literal)).toBe(true)
    }
    expect(new Set(literais)).toEqual(TIPOS_ESPERADOS)
  })
})
