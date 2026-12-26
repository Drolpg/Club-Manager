import { screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir } from './test/abrir'
import { confirmarNoDialogo } from './test/confirmar'
import { DIRETOR, SEM_GOOGLE, erro, simularApi, type Chamada } from './test/api'
import { MENSALIDADE, REFERENCIAS_DE_GASTOS, VAZIA, detalheDaCobranca } from './test/dados'

// RF-048 a RF-050, RF-055, RF-064: a pessoa é escolhida pelo nome, na lista que a API dá para aquela finalidade.

const LISTA = [
  { id: 'p-1', nome: 'Caio Diretor' },
  { id: 'p-2', nome: 'Dora Diretora' },
  { id: 'p-3', nome: 'Edu Diretor' },
]
const rotaDas = (finalidade: string) => `/financeiro/pessoas/?finalidade=${finalidade}`
const NENHUMA = 'Nenhuma pessoa disponível para escolher.'

interface Caso {
  nome: string
  caminho: string
  permissoes: string[]
  finalidade: string
  formulario: string
  campo: string
  botao: string
  envio: string
  chave: string
  falha: string
  antes?: (user: UserEvent) => Promise<void>
}

const CASOS: Caso[] = [
  {
    nome: 'cobrança avulsa',
    caminho: '/cobrancas',
    permissoes: ['cobrancas.criar'],
    finalidade: 'devedor',
    formulario: 'Nova cobrança avulsa',
    campo: 'Devedor',
    botao: 'Criar cobrança',
    envio: '/financeiro/cobrancas/',
    chave: 'devedor_id',
    falha: 'Não foi possível carregar: diretores.',
  },
  {
    nome: 'recorrência',
    caminho: '/recorrencias',
    permissoes: ['cobrancas.criar'],
    finalidade: 'devedor',
    formulario: 'Nova recorrência',
    campo: 'Devedor',
    botao: 'Criar recorrência',
    envio: '/financeiro/recorrencias/',
    chave: 'devedor_id',
    falha: 'Não foi possível carregar as pessoas.',
  },
  {
    nome: 'suspensão',
    caminho: '/recorrencias',
    permissoes: ['cobrancas.suspender'],
    finalidade: 'suspensao',
    formulario: 'Nova suspensão',
    campo: 'Diretor',
    botao: 'Suspender',
    envio: '/financeiro/suspensoes/',
    chave: 'diretor_id',
    falha: 'Não foi possível carregar as pessoas.',
  },
  {
    nome: 'pagamento em mão',
    caminho: '/cobrancas/c-1',
    permissoes: [],
    finalidade: 'recebedor',
    formulario: 'Registrar pagamento',
    campo: 'Recebedor',
    botao: 'Confirmar',
    envio: '/financeiro/cobrancas/c-1/pagamentos/',
    chave: 'recebedor_id',
    falha: 'Não foi possível carregar as pessoas.',
    antes: async (user) => {
      await user.click(await screen.findByRole('button', { name: 'Registrar pagamento' }))
      await user.selectOptions(screen.getByLabelText('Forma'), 'EM_MAO')
    },
  },
]

/** Quem não é admin: só as permissões dadas, e a lista de pessoas só da finalidade dada. */
async function abrirFormulario(
  caso: Pick<Caso, 'caminho' | 'permissoes' | 'finalidade' | 'formulario' | 'envio' | 'antes'>,
  pessoas: unknown = LISTA,
  extras: Record<string, unknown> = {},
) {
  const chamadas = simularApi({
    'GET /acesso/sessao/': { usuario: { ...DIRETOR, tem_cargo: true } },
    'GET /notificacoes/resumo/': { nao_lidas: 0, mais_recente_id: null },
    'GET /permissoes/minhas/': {
      cargo: { id: 'ca-1', nome: 'Tesoureiro', ativo: true },
      setores: [],
      permissoes: caso.permissoes.map((codigo) => ({ codigo, nome: codigo, origens: [] })),
    },
    ...SEM_GOOGLE,
    'GET /financeiro/categorias/?natureza=ENTRADA': [MENSALIDADE],
    'GET /financeiro/chaves-pix/': [],
    'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS,
    'GET /financeiro/cobrancas/?limite=20': VAZIA,
    'GET /financeiro/recorrencias/': [],
    'GET /financeiro/suspensoes/': [],
    'GET /financeiro/cobrancas/c-1/': detalheDaCobranca('c-1', {
      devedor: { id: DIRETOR.id, nome: DIRETOR.nome },
      acoes: ['registrar_pagamento'],
    }),
    'GET /financeiro/cobrancas/c-1/historico/': [],
    [`GET ${rotaDas(caso.finalidade)}`]: pessoas,
    [`POST ${caso.envio}`]: [201, detalheDaCobranca('c-1')],
    ...extras,
  })
  const user = userEvent.setup()
  abrir(caso.caminho)
  await caso.antes?.(user)
  return { chamadas, user, formulario: within(await screen.findByRole('form', { name: caso.formulario })) }
}

const envios = (chamadas: Chamada[]) => chamadas.filter((c) => c.metodo === 'POST')

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('escolha da pessoa por quem não é admin', () => {
  it.each(CASOS)('$nome: escolhe pelo nome e envia o ID', async (caso) => {
    const { chamadas, user, formulario } = await abrirFormulario(caso)
    await formulario.findByRole('option', { name: 'Dora Diretora' }, { timeout: 2000 })

    await user.selectOptions(formulario.getByLabelText(caso.campo), 'Dora Diretora')
    await user.click(formulario.getByRole('button', { name: caso.botao }))

    await waitFor(() => expect(envios(chamadas)).toHaveLength(1))
    expect(envios(chamadas)[0].caminho).toBe(caso.envio)
    expect(envios(chamadas)[0].corpo).toMatchObject({ [caso.chave]: 'p-2' })
    // Só a lista da finalidade dele: as outras a API nem daria.
    const pedidas = chamadas.filter((c) => c.caminho.includes('/pessoas/') || c.caminho.includes('/usuarios/'))
    expect(pedidas.map((c) => c.caminho)).toEqual([rotaDas(caso.finalidade)])
  })

  it.each(CASOS)('$nome: sem escolher, nada é enviado', async (caso) => {
    const { chamadas, user, formulario } = await abrirFormulario(caso)
    await formulario.findByRole('option', { name: 'Dora Diretora' }, { timeout: 2000 })

    await user.click(formulario.getByRole('button', { name: caso.botao }))

    expect(formulario.getByLabelText(caso.campo)).toBeInvalid()
    expect(envios(chamadas)).toEqual([])
  })

  it.each(CASOS)('$nome: com a lista vazia, avisa e não envia', async (caso) => {
    const { chamadas, user, formulario } = await abrirFormulario(caso, [])

    expect(await formulario.findByText(NENHUMA)).toBeInTheDocument()
    await user.click(formulario.getByRole('button', { name: caso.botao }))
    expect(envios(chamadas)).toEqual([])
  })

  it.each(CASOS)('$nome: a lista que falha avisa e pode ser pedida de novo', async (caso) => {
    let vezes = 0
    const { chamadas, user, formulario } = await abrirFormulario(caso, () =>
      vezes++ === 0 ? erro(500, 'INTERNAL_ERROR') : LISTA,
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(caso.falha)
    expect(formulario.queryByText(NENHUMA)).not.toBeInTheDocument()
    await user.click(formulario.getByRole('button', { name: caso.botao }))
    expect(envios(chamadas)).toEqual([])
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))

    expect(await formulario.findByRole('option', { name: 'Dora Diretora' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('cobrança em lote', () => {
  const LOTE = { ...CASOS[0], formulario: 'Cobrança em lote', envio: '/financeiro/cobrancas/lote/' }

  it('envia só as pessoas marcadas', async () => {
    const { chamadas, user, formulario } = await abrirFormulario(LOTE)
    const pessoas = within(await formulario.findByRole('group', { name: 'Devedores' }))
    await user.click(await pessoas.findByRole('checkbox', { name: 'Caio Diretor' }))
    await user.click(pessoas.getByRole('checkbox', { name: 'Dora Diretora' }))
    await user.click(pessoas.getByRole('checkbox', { name: 'Edu Diretor' }))
    await user.click(pessoas.getByRole('checkbox', { name: 'Dora Diretora' }))

    await user.click(formulario.getByRole('button', { name: 'Criar em lote' }))
    await confirmarNoDialogo(user, 'Criar em lote')

    await waitFor(() => expect(envios(chamadas)).toHaveLength(1))
    expect(envios(chamadas)[0].corpo).toMatchObject({
      devedor_ids: ['p-1', 'p-3'],
      todos_ativos_com_cargo: false,
    })
  })

  it('sem ninguém marcado não envia; com "todos", envia sem lista', async () => {
    const { chamadas, user, formulario } = await abrirFormulario(LOTE)
    const botao = formulario.getByRole('button', { name: 'Criar em lote' })
    await formulario.findByRole('checkbox', { name: 'Caio Diretor' })
    expect(formulario.getByText('Escolha ao menos uma pessoa.')).toBeInTheDocument()
    expect(botao).toBeDisabled()

    await user.click(formulario.getByLabelText('Todos os diretores ativos com cargo'))
    expect(formulario.queryByRole('group', { name: 'Devedores' })).not.toBeInTheDocument()
    await user.click(botao)
    await confirmarNoDialogo(user, 'Criar em lote')

    await waitFor(() => expect(envios(chamadas)).toHaveLength(1))
    expect(envios(chamadas)[0].corpo).toMatchObject({ devedor_ids: [], todos_ativos_com_cargo: true })
  })

  it('com a lista vazia, avisa e não envia', async () => {
    const { formulario } = await abrirFormulario(LOTE, [])

    expect(await formulario.findByText(NENHUMA)).toBeInTheDocument()
    expect(formulario.getByRole('button', { name: 'Criar em lote' })).toBeDisabled()
  })
})

describe('recusa da API', () => {
  it('marca o campo da pessoa', async () => {
    const { user, formulario } = await abrirFormulario(CASOS[0], LISTA, {
      'POST /financeiro/cobrancas/': erro(400, 'VALIDATION_ERROR', 'x', {
        devedor_id: [{ message: 'Escolha outra pessoa.', code: 'invalid' }],
      }),
    })
    await formulario.findByRole('option', { name: 'Dora Diretora' }, { timeout: 2000 })
    await user.selectOptions(formulario.getByLabelText('Devedor'), 'p-2')

    await user.click(formulario.getByRole('button', { name: 'Criar cobrança' }))

    expect(await formulario.findByText('Escolha outra pessoa.')).toHaveClass('erro-de-campo')
    expect(formulario.getByLabelText('Devedor')).toHaveAttribute('aria-invalid', 'true')
  })
})
