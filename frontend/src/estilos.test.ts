import { describe, expect, it } from 'vitest'
import { MARCA_PADRAO_NEUTRA } from './api/marca'

const fontes = Object.keys(import.meta.glob('./assets/fontes/*'))
const [css] = Object.values(
  import.meta.glob<string>('./index.css', { query: '?raw', import: 'default', eager: true }),
)

/** As declarações `--nome: valor` do primeiro `:root`. */
function variaveisDaRaiz(): Record<string, string> {
  const bloco = /:root \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? ''
  return Object.fromEntries([...bloco.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]))
}

function luminancia(cor: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const canal = parseInt(cor.slice(i, i + 2), 16) / 255
    return canal <= 0.04045 ? canal / 12.92 : ((canal + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contraste(a: string, b: string): number {
  const [clara, escura] = [luminancia(a), luminancia(b)].sort((x, y) => y - x)
  return (clara + 0.05) / (escura + 0.05)
}

const misturar = (a: string, peso: number, b: string) =>
  `#${[1, 3, 5]
    .map((i) => {
      const canal = parseInt(a.slice(i, i + 2), 16) * peso + parseInt(b.slice(i, i + 2), 16) * (1 - peso)
      return Math.round(canal).toString(16).padStart(2, '0')
    })
    .join('')}`

/** A cor que uma variável tem dentro do `.ds-destaque`, com as trocas que ele faz sobre os tokens do tema. */
function corNoDestaque(nome: string, tokens: Record<string, string>): string {
  const bloco = /\n\.ds-destaque \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? ''
  const trocas = new Map([...bloco.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]))
  const cor = (variavel: string): string => {
    const valor = trocas.get(variavel) ?? tokens[variavel]
    const direta = /^var\((--[\w-]+)\)$/.exec(valor)
    if (direta) return tokens[direta[1]]
    const mistura = /^color-mix\(in srgb, var\((--[\w-]+)\) (\d+)%, var\((--[\w-]+)\)\)$/.exec(valor)
    return mistura ? misturar(tokens[mistura[1]], Number(mistura[2]) / 100, tokens[mistura[3]]) : valor
  }
  return cor(nome)
}

describe('base visual do site', () => {
  it('a Outfit é local, nos pesos do modelo, e leva a licença', () => {
    expect(fontes).toEqual(
      expect.arrayContaining([
        './assets/fontes/OFL-Outfit.txt',
        './assets/fontes/outfit-500-700-latin.woff2',
        './assets/fontes/outfit-500-700-latin-ext.woff2',
      ]),
    )
    expect(css).toContain("url('./assets/fontes/outfit-500-700-latin.woff2')")
    expect(css).not.toMatch(/url\(['"]?https?:/)
    const raiz = variaveisDaRaiz()
    expect(raiz['--fonte-titulo']).toMatch(/^'Outfit'/)
    expect(raiz['--fonte-valor']).toMatch(/^'Outfit'/)
    expect(raiz['--fonte-numero']).toMatch(/^'Inter'/)
  })

  it('toda variável usada existe, e o :root repete o tema claro neutro', () => {
    const raiz = variaveisDaRaiz()
    // As que cada componente define no próprio elemento.
    const doComponente = ['--parte', '--letras']
    const usadas = new Set([...css.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]))
    expect([...usadas].filter((nome) => !(nome in raiz) && !doComponente.includes(nome))).toEqual([])
    for (const [nome, valor] of Object.entries(MARCA_PADRAO_NEUTRA.temas.claro)) {
      expect(`${nome} ${raiz[nome]?.toUpperCase()}`).toBe(`${nome} ${valor}`)
    }
  })

  it('fundo, cartão e borda vêm dos tokens do redesign', () => {
    expect(css).not.toMatch(/var\(--(fundo|superficie|superficie-sutil|borda)\)/)
  })

  it.each(['claro', 'escuro', 'neutro'] as const)(
    'no tema %s, os textos passam em 4,5 no cartão e na linha alternada da tabela',
    (tema) => {
      const tokens = MARCA_PADRAO_NEUTRA.temas[tema]
      const textos = ['--texto', '--texto-suave', '--ok', '--aviso', '--erro', '--marca-texto-destaque']
      for (const texto of textos) {
        // A linha alternada fica entre as duas superfícies: passar nas duas cobre o meio.
        for (const superficie of ['--cartao-fundo', '--cartao-sutil']) {
          expect(contraste(tokens[texto], tokens[superficie])).toBeGreaterThanOrEqual(4.5)
        }
      }
    },
  )

  it.each(['claro', 'escuro', 'neutro'] as const)(
    'no tema %s, os botões dentro do destaque passam em 4,5, parados e com o mouse em cima',
    (tema) => {
      const tokens = MARCA_PADRAO_NEUTRA.temas[tema] as unknown as Record<string, string>
      const [fundo, texto, erro] = ['--cartao-sutil', '--texto', '--erro'].map((v) =>
        corNoDestaque(v, tokens),
      )
      // O secundário, ele com o mouse em cima (o fundo ganha 8% do texto) e o de perigo com o mouse em cima.
      expect(contraste(texto, fundo)).toBeGreaterThanOrEqual(4.5)
      expect(contraste(texto, misturar(fundo, 0.92, texto))).toBeGreaterThanOrEqual(4.5)
      expect(contraste(erro, fundo)).toBeGreaterThanOrEqual(4.5)
    },
  )

  it('no celular, uma palavra longa quebra na célula, em vez de alargar a lista toda', () => {
    const celula = /\.ds-tabela-envoltoria:has\(td\[data-label\]\) tbody td \{([\s\S]*?)\}/.exec(css)?.[1]
    expect(celula).toMatch(/overflow-wrap:\s*anywhere/)
  })
})
