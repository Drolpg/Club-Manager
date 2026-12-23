import { describe, expect, it, vi } from 'vitest'
import * as aprovacoes from './api/aprovacoes'
import * as financeiro from './api/financeiro'
import { ACESSO_TOTAL } from './api/permissoes'
import * as minhas from './useMinhas'

// RNF-01: quem decide a permissão é a API. Um código que só existe no site esconde a tela de quem pode usá-la,
// e os dados simulados dos outros testes não percebem. Aqui a comparação é com o código do backend.

// Lidos pelo sistema de arquivos: o Vite não importa nada de fora de `frontend/`, de onde os testes rodam.
const DECLARACOES = [
  'aprovacoes/tipos.py',
  'comunicacao/domain/autorizacao.py',
  'eventos/domain/autorizacao.py',
  'financeiro/domain/autorizacao.py',
  'financeiro/tipos.py',
  'marca/apps.py',
  'permissoes/catalogo.py',
  'permissoes/domain/resolucao.py',
]
const { readFileSync } = await vi.importActual<{
  readFileSync: (caminho: string, codificacao: 'utf8') => string
}>('node:fs')
const FONTES = DECLARACOES.map((arquivo) => readFileSync(`../backend/${arquivo}`, 'utf8')).join('\n')

/** Os códigos das constantes do backend cujo nome começa por um dos prefixos. */
function daApi(prefixos: string): Set<string> {
  const constante = new RegExp(`^(?:${prefixos})\\w* = "([a-z_.]+)"`, 'gm')
  return new Set([...FONTES.matchAll(constante)].map((achado) => achado[1]))
}

const textos = (modulo: Record<string, unknown>, nome: RegExp) =>
  Object.entries(modulo).flatMap(([chave, valor]) =>
    nome.test(chave) && typeof valor === 'string' ? [valor] : [],
  )

describe('códigos que o site compartilha com a API', () => {
  const permissoes = [
    ...textos({ ...financeiro }, /^PERM_/),
    ...textos({ ...minhas }, /^[A-Z_]+$/),
    ACESSO_TOTAL,
  ]
  const decisoes = [
    ...Object.values(financeiro.TIPO_DECISAO_FINANCEIRO),
    ...Object.values(aprovacoes.TIPO_DE_DECISAO),
  ]

  it('acha os códigos dos dois lados', () => {
    expect(permissoes).toHaveLength(15)
    expect(daApi('PERM_').size).toBeGreaterThan(15)
    expect(decisoes.length).toBeGreaterThan(10)
  })

  it.each(permissoes)('a permissão "%s" existe na API', (codigo) => {
    expect(daApi('PERM_|CONVITES_|ACESSO_TOTAL')).toContain(codigo)
  })

  it.each([...new Set(decisoes)])('o tipo de decisão "%s" existe na API', (codigo) => {
    expect(daApi('DECISAO_|APROVAR|CONTESTAR|RECUSAR')).toContain(codigo)
  })
})
