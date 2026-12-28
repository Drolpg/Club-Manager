import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MARCA_PADRAO_NEUTRA } from './api/marca'
import { abrir } from './test/abrir'
import { erro, simularApi } from './test/api'
import { AGORA, BIA, COMO_ADMIN, REFERENCIAS_DE_GASTOS, VAZIA } from './test/dados'
import { segurar } from './test/segurar'

// "Nenhum" só aparece quando a API disse que não há nenhum: nunca durante a carga nem depois de uma falha.

const COMUNICADO = {
  id: 'k1',
  tipo: 'COMUNICADO',
  titulo: 'Aviso',
  texto: 'Texto do aviso',
  autor: BIA,
  situacao: 'PUBLICADO',
  fixado: false,
  fixado_em: null,
  publicado_em: AGORA,
  editado: false,
  editado_em: null,
  despublicado: null,
  documentos: [],
  reacoes: { contagem: { CIENTE: 0, DE_ACORDO: 0, DUVIDA: 0, COMEMORACAO: 0 }, minha: null },
  total_de_comentarios: 0,
  acoes: ['comentar'],
}

const CASOS = [
  {
    nome: 'estornos',
    caminho: '/saidas',
    rota: 'GET /financeiro/estornos/?limite=20',
    vazia: VAZIA,
    frase: 'Nenhum estorno registrado.',
    outras: {
      'GET /financeiro/caixa/': {
        total_entradas_validadas: '0.00',
        total_saidas_liquidadas: '0.00',
        total_comprometido: '0.00',
      },
      'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS,
      'GET /financeiro/saidas/?limite=20': VAZIA,
    },
  },
  {
    nome: 'meus relatórios',
    caminho: '/relatorios',
    rota: 'GET /relatorios/pedidos/',
    vazia: VAZIA,
    frase: 'Você ainda não pediu nenhum relatório.',
    outras: { 'GET /relatorios/tipos/': [] },
  },
  {
    nome: 'motivos de decisão',
    caminho: '/admin/motivos',
    rota: 'GET /aprovacoes/motivos/?todos=1',
    vazia: [],
    frase: 'Nenhum motivo cadastrado.',
    outras: {
      'GET /aprovacoes/tipos-de-decisao/': [{ codigo: 'solicitacao.aprovar', nome: 'Aprovar solicitação' }],
    },
  },
  {
    nome: 'documentos do comunicado novo',
    caminho: '/feed/novo',
    rota: 'GET /comunicacao/documentos/',
    vazia: VAZIA,
    frase: 'Nenhum documento vigente na aba.',
    outras: {},
  },
  {
    nome: 'comentários',
    caminho: '/feed/k1',
    rota: 'GET /comunicacao/comunicados/k1/comentarios/',
    vazia: VAZIA,
    frase: 'Nenhum comentário ainda.',
    outras: { 'GET /comunicacao/comunicados/k1/': COMUNICADO },
  },
  {
    nome: 'histórico da marca',
    caminho: '/admin/marca',
    rota: 'GET /marca/historico/?limite=20',
    vazia: VAZIA,
    frase: 'Nenhuma alteração registrada ainda.',
    outras: { 'GET /marca/': MARCA_PADRAO_NEUTRA },
  },
]

afterEach(() => vi.unstubAllGlobals())

describe('lista vazia', () => {
  it.each(CASOS)('$nome: só diz que não há nada depois da resposta', async (caso) => {
    const chamadas = simularApi({ ...COMO_ADMIN, ...caso.outras, [caso.rota]: caso.vazia })
    const lista = segurar(caso.rota)
    abrir(caso.caminho)
    await waitFor(() =>
      expect(chamadas.some((c) => `${c.metodo} ${c.caminho}` === caso.rota)).toBe(true),
    )
    await waitFor(() => new Promise((ok) => setTimeout(ok, 50)))
    expect(screen.queryByText(caso.frase)).not.toBeInTheDocument()
    lista.soltar()
    expect(await screen.findByText(caso.frase)).toBeInTheDocument()
  })

  it.each(CASOS)('$nome: a falha aparece, e não como lista vazia', async (caso) => {
    simularApi({ ...COMO_ADMIN, ...caso.outras, [caso.rota]: erro(500, 'FALHA_DE_TESTE', 'A lista falhou.') })
    abrir(caso.caminho)
    expect(await screen.findByText('A lista falhou.')).toBeInTheDocument()
    expect(screen.queryByText(caso.frase)).not.toBeInTheDocument()
  })

  it.each(CASOS.slice(3))('$nome: dá para tentar de novo', async (caso) => {
    let falhar = true
    simularApi({
      ...COMO_ADMIN,
      ...caso.outras,
      [caso.rota]: () => (falhar ? erro(500, 'FALHA_DE_TESTE', 'A lista falhou.') : caso.vazia),
    })
    abrir(caso.caminho)
    const tentar = await screen.findByRole('button', { name: 'Tentar de novo' })
    falhar = false
    await userEvent.click(tentar)
    expect(await screen.findByText(caso.frase)).toBeInTheDocument()
    expect(screen.queryByText('A lista falhou.')).not.toBeInTheDocument()
  })
})
