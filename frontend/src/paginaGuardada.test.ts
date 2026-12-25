import { afterEach, describe, expect, it, vi } from 'vitest'
import { naoReaproveitarPagina } from './paginaGuardada'

// Depois de sair, o "voltar" do navegador pode trazer a cópia da página da conta anterior (RF-011).

const { readFileSync } = await vi.importActual<{
  readFileSync: (caminho: string, codificacao: 'utf8') => string
}>('node:fs')

function avisar(tipo: 'pagehide' | 'pageshow', persisted: boolean) {
  window.dispatchEvent(Object.assign(new Event(tipo), { persisted }))
}

let parar = () => {}
afterEach(() => parar())

describe('página guardada pelo navegador', () => {
  it('a cópia sai escondida e, ao voltar, é carregada de novo', () => {
    const recarregar = vi.fn()
    parar = naoReaproveitarPagina(recarregar)
    avisar('pagehide', true)
    expect(document.documentElement).not.toBeVisible()
    expect(recarregar).not.toHaveBeenCalled()
    avisar('pageshow', true)
    expect(recarregar).toHaveBeenCalledTimes(1)
    // Continua escondida até a página nova chegar.
    expect(document.documentElement).not.toBeVisible()
  })

  it('a página carregada do jeito comum não é tocada', () => {
    const recarregar = vi.fn()
    parar = naoReaproveitarPagina(recarregar)
    avisar('pageshow', false)
    avisar('pagehide', false)
    expect(recarregar).not.toHaveBeenCalled()
    expect(document.documentElement).toBeVisible()
  })

  it('o site liga essa proteção ao abrir', () => {
    expect(readFileSync('src/main.tsx', 'utf8')).toMatch(/^naoReaproveitarPagina\(\)$/m)
  })

  it('o proxy manda não guardar a página, e deixa os arquivos com hash como estão', () => {
    const doSite = readFileSync('Caddyfile', 'utf8').split('\thandle {')[1]
    expect(doSite).toMatch(/@foraDosArquivos not path \/assets\/\*\n/)
    expect(doSite).toMatch(/header @foraDosArquivos Cache-Control no-store\n/)
    expect(doSite.match(/Cache-Control/g)).toHaveLength(1)
  })
})
