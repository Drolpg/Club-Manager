import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MARCA_PADRAO_NEUTRA } from './api/marca'
import { ProvedorDeMarca, useMarca } from './marca'
import { simularApi } from './test/api'

const { existsSync, readFileSync } = await vi.importActual<{
  existsSync: (caminho: string) => boolean
  readFileSync: (caminho: string, codificacao: 'utf8') => string
}>('node:fs')

const PAGINA = new DOMParser().parseFromString(readFileSync('index.html', 'utf8'), 'text/html')
const RELACOES = ['icon', 'apple-touch-icon'] as const
const ESCUDO = '/api/v1/marca/ativos/11111111-1111-7111-8111-111111111111/'
const OUTRO_ESCUDO = '/api/v1/marca/ativos/22222222-2222-7222-8222-222222222222/'
const DO_CLUBE = { ...MARCA_PADRAO_NEUTRA, nome_do_clube: 'Clube do Bairro', escudo_url: ESCUDO }

function linksDaPagina(relacao: string, pagina: Document = document) {
  return [...pagina.querySelectorAll<HTMLLinkElement>(`link[rel="${relacao}"]`)]
}

function enderecos(pagina: Document = document) {
  return RELACOES.map((relacao) => linksDaPagina(relacao, pagina).map((link) => link.getAttribute('href')))
}

function Trocas() {
  const { marca, falhaDaLeitura, recarregarMarca, alterarTemaLocal } = useMarca()
  return (
    <>
      <p>{falhaDaLeitura ? 'sem marca' : marca.nome_do_clube}</p>
      <button type="button" onClick={() => void recarregarMarca({ ...marca, escudo_url: OUTRO_ESCUDO })}>
        Trocar
      </button>
      <button type="button" onClick={() => void recarregarMarca({ ...marca, escudo_url: null })}>
        Tirar
      </button>
      <button type="button" onClick={() => alterarTemaLocal('escuro')}>
        Escuro
      </button>
    </>
  )
}

function abrir() {
  return render(
    <ProvedorDeMarca>
      <Trocas />
    </ProvedorDeMarca>,
  )
}

// O teste parte do cabeçalho que o site entrega, e não de um vazio.
beforeEach(() => {
  document.head.innerHTML = PAGINA.head.innerHTML
})

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.removeItem('cm_tema')
  document.documentElement.removeAttribute('data-tema')
  document.documentElement.removeAttribute('style')
  document.head.innerHTML = ''
})

describe('ícone do clube na aba e na tela inicial', () => {
  it('a página já chega com os ícones padrão, e os arquivos deles existem', () => {
    const padrao = enderecos(PAGINA)
    expect(padrao).toEqual([['/icone.svg'], ['/icone-toque.png']])
    for (const endereco of padrao.flat()) expect(existsSync(`public${endereco}`)).toBe(true)
  })

  it('o ícone padrão é o mesmo escudo que o site desenha quando o clube não tem imagem', () => {
    const desenhos = readFileSync('src/ui/Icones.tsx', 'utf8')
    const traco = /IconeEscudoPadrao[\s\S]*?<path d="([^"]+)"/.exec(desenhos)?.[1]
    expect(traco).toBeDefined()
    expect(readFileSync('public/icone.svg', 'utf8')).toContain(`d="${traco}"`)
  })

  it('usa o escudo quando a marca chega, troca quando ela muda e volta ao padrão sem ele', async () => {
    simularApi({ 'GET /marca/': DO_CLUBE })
    const user = userEvent.setup()
    abrir()
    expect(enderecos()).toEqual([['/icone.svg'], ['/icone-toque.png']])

    await screen.findByText('Clube do Bairro')
    expect(enderecos()).toEqual([[ESCUDO], [ESCUDO]])
    expect(document.title).toBe('Clube do Bairro')

    await user.click(screen.getByRole('button', { name: 'Trocar' }))
    await waitFor(() => expect(enderecos()).toEqual([[OUTRO_ESCUDO], [OUTRO_ESCUDO]]))

    await user.click(screen.getByRole('button', { name: 'Tirar' }))
    await waitFor(() => expect(enderecos()).toEqual([['/icone.svg'], ['/icone-toque.png']]))
  })

  it('sem conseguir ler a marca, fica com o ícone padrão', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    abrir()
    await screen.findByText('sem marca')
    expect(enderecos()).toEqual([['/icone.svg'], ['/icone-toque.png']])
  })

  it('trocar o tema não mexe no ícone, para o navegador não o buscar de novo', async () => {
    simularApi({ 'GET /marca/': DO_CLUBE })
    const user = userEvent.setup()
    abrir()
    await screen.findByText('Clube do Bairro')

    const mudancas: MutationRecord[] = []
    const observador = new MutationObserver((registros) => mudancas.push(...registros))
    observador.observe(document.head, { subtree: true, attributes: true, attributeFilter: ['href'] })
    await user.click(screen.getByRole('button', { name: 'Escuro' }))
    expect(document.documentElement.dataset.tema).toBe('escuro')
    mudancas.push(...observador.takeRecords())
    observador.disconnect()
    expect(mudancas).toHaveLength(0)
  })
})
