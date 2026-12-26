import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { ADMIN, SEM_GOOGLE, simularApi } from './test/api'

const ANA = { id: 'u-0', nome: 'Ana Admin' }
const BASE = {
  'GET /acesso/sessao/': { usuario: { ...ADMIN, tem_cargo: true } },
  'GET /permissoes/minhas/': { cargo: null, setores: [], permissoes: [] },
  'GET /notificacoes/resumo/': { nao_lidas: 0, mais_recente_id: null },
  ...SEM_GOOGLE,
}

const [css] = Object.values(
  import.meta.glob<string>('./index.css', { query: '?raw', import: 'default', eager: true }),
)
const telas = Object.values(
  import.meta.glob<string>(['./**/*.tsx', '!./**/*.test.tsx'], {
    query: '?raw',
    import: 'default',
    eager: true,
  }),
).join('\n')

afterEach(() => vi.unstubAllGlobals())

describe('formulários longos: cartões com título por assunto e o envio no fim', () => {
  it.each([
    {
      caminho: '/gastos/novo',
      nome: 'Nova solicitação de gasto',
      partes: ['O gasto', 'Cotação e aprovação'],
      grupo: 'Itens do gasto',
      envio: 'Enviar solicitação',
    },
    {
      caminho: '/eventos/novo',
      nome: 'Propor evento',
      partes: ['Sobre o evento', 'Quando e onde', 'Custo e aprovação'],
      grupo: null,
      envio: 'Propor evento',
    },
    {
      caminho: '/feed/novo',
      nome: 'Publicar comunicado',
      partes: ['O comunicado'],
      grupo: 'Documentos já enviados',
      envio: 'Publicar',
    },
  ])('$nome', async ({ caminho, nome, partes, grupo, envio }) => {
    simularApi({
      ...BASE,
      'GET /financeiro/referencias-gastos/': {
        categorias_saida: [],
        categorias_entrada: [],
        setores: [],
        aprovadores_gastos: [ANA],
        diretores_ativos: [],
        precisa_indicar_aprovador: true,
        aprovadores_elegiveis: [ANA],
      },
      'GET /eventos/referencias/': {
        categorias: [],
        aprovadores_eventos: [ANA],
        precisa_indicar_aprovador: true,
        aprovadores_elegiveis: [ANA],
      },
      'GET /comunicacao/documentos/?situacao=VIGENTE': { itens: [], tem_mais: false },
    })
    render(
      <MemoryRouter initialEntries={[caminho]}>
        <App />
      </MemoryRouter>,
    )
    const formulario = await screen.findByRole('form', { name: nome })
    const titulos = within(formulario)
      .getAllByRole('heading', { level: 2 })
      .map((titulo) => titulo.textContent)
    expect(titulos).toEqual(partes)
    const cartoes = [...formulario.children].filter((filho) => filho.classList.contains('ds-cartao'))
    expect(cartoes).toHaveLength(partes.length + (grupo ? 1 : 0))
    if (grupo) {
      expect(within(formulario).getByRole('group', { name: grupo }).closest('.ds-cartao')).not.toBeNull()
    }
    expect(formulario.lastElementChild).toContainElement(
      within(formulario).getByRole('button', { name: envio }),
    )
  })
})

describe('o que ficou sem uso saiu', () => {
  it('toda classe do CSS aparece em alguma tela', () => {
    const semComentarios = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\([^)]*\)/g, '')
    const classes = new Set([...semComentarios.matchAll(/\.([a-z][\w-]*)/g)].map((m) => m[1]))
    // As variantes nascem de um molde com crase: `ds-selo--${tom}`.
    const usada = (classe: string) =>
      new RegExp(`(?<![\\w-])${classe}(?![\\w-])`).test(telas) ||
      (classe.includes('--') && telas.includes(`${classe.split('--')[0]}--\${`))
    expect([...classes].filter((classe) => !usada(classe))).toEqual([])
  })

  it('a fonte antiga de título não é mais servida', () => {
    expect(css).not.toContain('Plus Jakarta Sans')
  })
})
