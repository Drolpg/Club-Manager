import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { DIRETOR, SEM_GOOGLE, simularApi, type Chamada } from './test/api'

// RF-035 e RF-086: o campo do aprovador indicado, no formulário do evento e no orçamento dele, obedece à
// resposta da API; o site não decide quem precisa indicar nem quem pode ser indicado.

const BIA = { id: 'u-1', nome: 'Bia Diretora' }
const CAIO = { id: 'u-2', nome: 'Caio Eventos' }
const DORA = { id: 'u-3', nome: 'Dora Fiscal' }
const ELIANE = { id: 'u-4', nome: 'Eliane Fiscal' }

function comPermissoes(...codigos: string[]) {
  return {
    'GET /acesso/sessao/': { usuario: { ...DIRETOR, tem_cargo: true } },
    'GET /permissoes/minhas/': {
      cargo: { id: 'ca-1', nome: 'Diretor', ativo: true },
      setores: [],
      permissoes: codigos.map((codigo) => ({ codigo, nome: codigo, origens: [] })),
    },
    ...SEM_GOOGLE,
    'GET /notificacoes/resumo/': { nao_lidas: 0, mais_recente_id: null },
  }
}

function abrir(caminho: string) {
  return render(
    <MemoryRouter initialEntries={[caminho]}>
      <App />
    </MemoryRouter>,
  )
}

function corposDe(chamadas: Chamada[], caminho: string) {
  return chamadas.filter((c) => c.metodo === 'POST' && c.caminho === caminho).map((c) => c.corpo)
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('aprovador indicado no formulário do evento', () => {
  function referenciasDoEvento(precisaIndicar: boolean) {
    return {
      categorias: [{ id: 'cat-1', nome: 'Jogo' }],
      // A lista antiga inclui quem propõe: a tela não pode mais montar o campo com ela.
      aprovadores_eventos: [BIA, CAIO, DORA],
      precisa_indicar_aprovador: precisaIndicar,
      aprovadores_elegiveis: precisaIndicar ? [DORA, ELIANE] : [],
    }
  }

  it('oferece só os elegíveis da API e envia o escolhido', async () => {
    const chamadas = simularApi({
      ...comPermissoes('eventos.propor', 'eventos.aprovar'),
      'GET /eventos/referencias/': referenciasDoEvento(true),
      'POST /eventos/': [201, { id: 'ev-9' }],
      'GET /eventos/ev-9/': [404, { error: { code: 'NOT_FOUND', message: 'x' } }],
    })
    const user = userEvent.setup()

    abrir('/eventos/novo')

    const campo = await screen.findByLabelText('Aprovador indicado')
    const opcoes = within(campo).getAllByRole('option').map((o) => o.textContent)
    expect(opcoes).toContain('Dora Fiscal')
    expect(opcoes).toContain('Eliane Fiscal')
    expect(opcoes).not.toContain('Bia Diretora')
    expect(opcoes).not.toContain('Caio Eventos')

    await user.type(screen.getByLabelText('Título'), 'Amistoso')
    await user.type(screen.getByLabelText('Local'), 'Campo')
    await user.type(screen.getByLabelText('Data e hora'), '2026-12-12T19:30')
    await user.selectOptions(screen.getByLabelText('Categoria'), 'cat-1')
    await user.selectOptions(campo, 'u-4')
    await user.click(screen.getByRole('button', { name: 'Propor evento' }))

    await waitFor(() => expect(corposDe(chamadas, '/eventos/')).toHaveLength(1))
    expect(corposDe(chamadas, '/eventos/')[0]).toMatchObject({ aprovador_indicado_id: 'u-4' })
  })

  it('não mostra o campo nem envia o aprovador quando a API não exige a indicação', async () => {
    const chamadas = simularApi({
      ...comPermissoes('eventos.propor'),
      'GET /eventos/referencias/': referenciasDoEvento(false),
      'POST /eventos/': [201, { id: 'ev-9' }],
      'GET /eventos/ev-9/': [404, { error: { code: 'NOT_FOUND', message: 'x' } }],
    })
    const user = userEvent.setup()

    abrir('/eventos/novo')

    await screen.findByRole('option', { name: 'Jogo' })
    expect(screen.queryByLabelText('Aprovador indicado')).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Título'), 'Amistoso')
    await user.click(screen.getByRole('button', { name: 'Propor evento' }))

    await waitFor(() => expect(corposDe(chamadas, '/eventos/')).toHaveLength(1))
    expect(corposDe(chamadas, '/eventos/')[0]).not.toHaveProperty('aprovador_indicado_id')
  })
})

describe('aprovador indicado no orçamento do evento', () => {
  const EVENTO = {
    id: 'ev-1',
    titulo: 'Evento ev-1',
    inicio: '2026-12-12T19:30:00-03:00',
    local: 'Campo do bairro',
    categoria_nome: 'Jogo',
    situacao: 'RECUSADO',
    descricao: 'Jogo de fim de ano',
    categoria_id: 'cat-1',
    envolve_custo: true,
    criado_em: '2026-11-20T10:00:00-03:00',
    proponente: BIA,
    solicitacao_do_evento: { id: 'sol-1', situacao: 'RECUSADA' },
    orcamento: null,
    presencas: { vou: [], nao_vou: [], sem_resposta: [BIA], minha: null },
    realizacao: null,
    cancelamento: null,
    acoes: ['vincular_orcamento'],
  }

  function referenciasDeGastos(precisaIndicar: boolean) {
    return {
      categorias_saida: [{ id: 'cat-s1', nome: 'Eventos' }],
      categorias_entrada: [],
      setores: [{ id: 'set-1', nome: 'Eventos' }],
      // A lista antiga inclui quem abre o orçamento: a tela não pode mais montar o campo com ela.
      aprovadores_gastos: [BIA, CAIO, DORA],
      diretores_ativos: [BIA, CAIO, DORA, ELIANE],
      precisa_indicar_aprovador: precisaIndicar,
      aprovadores_elegiveis: precisaIndicar ? [DORA, ELIANE] : [],
    }
  }

  function abrirEvento(precisaIndicar: boolean) {
    const chamadas = simularApi({
      ...comPermissoes('eventos.aprovar'),
      'GET /eventos/ev-1/': EVENTO,
      'GET /eventos/ev-1/historico/': [],
      'GET /aprovacoes/solicitacoes/sol-1/': [404, { error: { code: 'NOT_FOUND', message: 'x' } }],
      'GET /financeiro/saidas/?evento_id=ev-1': { itens: [], tem_mais: false },
      'GET /financeiro/referencias-gastos/': referenciasDeGastos(precisaIndicar),
      'POST /eventos/ev-1/orcamento/': [
        201,
        { ...EVENTO, orcamento: { solicitacao_id: 'sol-2', situacao: 'EM_APROVACAO' } },
      ],
    })
    abrir('/eventos/ev-1')
    return chamadas
  }

  async function preencher(user: ReturnType<typeof userEvent.setup>) {
    const form = await screen.findByRole('form', { name: 'Abrir orçamento' })
    const setor = within(form).getByLabelText('Setor')
    await within(setor).findByRole('option', { name: 'Eventos' })
    await user.selectOptions(setor, 'set-1')
    await user.type(within(form).getByLabelText('Descrição do item 1'), 'Arbitragem')
    await user.type(within(form).getByLabelText('Valor do item 1 (R$)'), '400.00')
    return form
  }

  it('mostra o campo obrigatório com os elegíveis da API e envia o aprovador escolhido', async () => {
    const chamadas = abrirEvento(true)
    const user = userEvent.setup()

    const form = await preencher(user)
    const campo = await within(form).findByLabelText('Aprovador indicado')
    expect(campo).toBeRequired()
    const opcoes = within(campo).getAllByRole('option').map((o) => o.textContent)
    expect(opcoes).toContain('Dora Fiscal')
    expect(opcoes).toContain('Eliane Fiscal')
    expect(opcoes).not.toContain('Bia Diretora')
    expect(opcoes).not.toContain('Caio Eventos')
    expect(opcoes).not.toContain('Qualquer aprovador')

    await user.selectOptions(campo, 'u-3')
    await user.click(within(form).getByRole('button', { name: 'Abrir orçamento' }))

    await waitFor(() => expect(corposDe(chamadas, '/eventos/ev-1/orcamento/')).toHaveLength(1))
    expect(corposDe(chamadas, '/eventos/ev-1/orcamento/')[0]).toMatchObject({ aprovador_indicado_id: 'u-3' })
  })

  it('não mostra o campo nem envia o aprovador quando a API não exige a indicação', async () => {
    const chamadas = abrirEvento(false)
    const user = userEvent.setup()

    const form = await preencher(user)
    expect(within(form).queryByLabelText(/Aprovador indicado/)).not.toBeInTheDocument()
    await user.click(within(form).getByRole('button', { name: 'Abrir orçamento' }))

    await waitFor(() => expect(corposDe(chamadas, '/eventos/ev-1/orcamento/')).toHaveLength(1))
    expect(corposDe(chamadas, '/eventos/ev-1/orcamento/')[0]).not.toHaveProperty('aprovador_indicado_id')
  })
})
