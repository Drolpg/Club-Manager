import { describe, expect, it, vi } from 'vitest'

// A política (CSP) é do proxy, e quem depende dela é o site: se um dos dois mudar sozinho, o botão do Google ou
// uma tela param só em produção. Este teste compara os dois.
const { readFileSync } = await vi.importActual<{
  readFileSync: (caminho: string, codificacao: 'utf8') => string
}>('node:fs')

const CADDYFILE = readFileSync('Caddyfile', 'utf8')

function diretivas(): Map<string, string[]> {
  const politica = /Content-Security-Policy "([^"]+)"/.exec(CADDYFILE)?.[1] ?? ''
  return new Map(
    politica.split(';').map((diretiva): [string, string[]] => {
      const [nome, ...origens] = diretiva.trim().split(/\s+/)
      return [nome, origens]
    }),
  )
}

describe('política de conteúdo do proxy', () => {
  it('libera o script do Google que o site carrega, e nenhum script embutido', () => {
    const script = /SCRIPT_DO_GOOGLE = '([^']+)'/.exec(readFileSync('src/componentes.tsx', 'utf8'))?.[1]

    expect(script).toBeDefined()
    expect(diretivas().get('script-src')).toEqual(["'self'", script])
  })

  it('libera o estilo, o quadro e as chamadas do botão do Google', () => {
    expect(diretivas().get('style-src')).toContain('https://accounts.google.com/gsi/style')
    expect(diretivas().get('frame-src')).toEqual(['https://accounts.google.com/gsi/'])
    expect(diretivas().get('connect-src')).toEqual(["'self'", 'https://accounts.google.com/gsi/'])
  })

  it('serve fontes e imagens do próprio site e recusa o resto', () => {
    expect(diretivas().get('default-src')).toEqual(["'self'"])
    expect(diretivas().get('font-src')).toEqual(["'self'"])
    expect(diretivas().get('img-src')).toEqual(["'self'", 'data:'])
    expect(diretivas().get('frame-ancestors')).toEqual(["'none'"])
  })

  it('não manda o caminho da página, que pode levar o token de um link, e continua mandando a origem', () => {
    expect(CADDYFILE.match(/^\s*Referrer-Policy .+$/gm)?.map((linha) => linha.trim())).toEqual([
      'Referrer-Policy strict-origin',
    ])
  })

  it('mantém o uso local em :8080 e manda HSTS só sobre HTTPS', () => {
    expect(CADDYFILE).toContain('{$SITE_ADDRESS::8080} {')
    expect(CADDYFILE).toMatch(/header @https Strict-Transport-Security "max-age=\d+"/)
  })
})
