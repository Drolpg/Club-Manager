import { act, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir } from './test/abrir'
import { DIRETOR, SEM_GOOGLE, simularApi } from './test/api'
import { MENSALIDADE, VAZIA } from './test/dados'

// RF-048, RF-050, RF-064, RF-071: quem tem a permissão, sem ser admin, vê o formulário; quem não tem, não vê.

function diretorCom(...codigos: string[]) {
  return {
    'GET /acesso/sessao/': { usuario: { ...DIRETOR, tem_cargo: true } },
    'GET /notificacoes/resumo/': { nao_lidas: 0, mais_recente_id: null },
    'GET /permissoes/minhas/': {
      cargo: { id: 'ca-1', nome: 'Tesoureiro', ativo: true },
      setores: [],
      permissoes: codigos.map((codigo) => ({ codigo, nome: codigo, origens: [] })),
    },
    'GET /financeiro/categorias/?natureza=ENTRADA': [MENSALIDADE],
    'GET /financeiro/chaves-pix/': [],
    'GET /financeiro/cobrancas/?limite=20': VAZIA,
    'GET /financeiro/recorrencias/': [],
    'GET /financeiro/suspensoes/': [],
    'GET /financeiro/entradas/resumo/': { total: '0.00', quantidade: 0 },
    'GET /financeiro/entradas/?limite=20': VAZIA,
    ...SEM_GOOGLE,
  }
}

const CRIAR = { codigo: 'cobrancas.criar', outra: 'cobrancas.suspender' }
const SUSPENDER = { codigo: 'cobrancas.suspender', outra: 'cobrancas.criar' }
const REGISTRAR = { codigo: 'entradas.registrar', outra: 'entradas.validar' }

const CASOS = [
  { formulario: 'Nova cobrança avulsa', caminho: '/cobrancas', ...CRIAR },
  { formulario: 'Cobrança em lote', caminho: '/cobrancas', ...CRIAR },
  { formulario: 'Nova recorrência', caminho: '/recorrencias', ...CRIAR },
  { formulario: 'Nova suspensão', caminho: '/recorrencias', ...SUSPENDER },
  { formulario: 'Registrar entrada', caminho: '/entradas', ...REGISTRAR },
]

const TITULO: Record<string, RegExp> = {
  '/cobrancas': /^Cobranças/,
  '/recorrencias': /^Recorrências/,
  '/entradas': /^Entradas/,
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('formulários do financeiro para quem não é admin', () => {
  it.each(CASOS)('"$formulario" aparece com $codigo', async ({ formulario, caminho, codigo }) => {
    simularApi(diretorCom(codigo))
    abrir(caminho)

    await screen.findByRole('heading', { level: 1, name: TITULO[caminho] })
    // As permissões chegam depois da tela: a espera curta é só por elas.
    const achado = await screen.findByRole('form', { name: formulario }, { timeout: 2000 })
    expect(achado).toBeInTheDocument()
  })

  it.each(CASOS)('"$formulario" não aparece só com $outra', async ({ formulario, caminho, outra }) => {
    const chamadas = simularApi(diretorCom(outra))
    abrir(caminho)

    await screen.findByRole('heading', { level: 1, name: TITULO[caminho] })
    await waitFor(() => expect(chamadas.some((c) => c.caminho === '/permissoes/minhas/')).toBe(true))
    await act(async () => undefined)

    expect(screen.queryByRole('form', { name: formulario })).not.toBeInTheDocument()
  })
})
