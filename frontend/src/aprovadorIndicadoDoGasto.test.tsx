import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { ADMIN, SEM_GOOGLE, erro, simularApi, type Chamada } from './test/api'

// RF-035 e RF-170: o campo do aprovador indicado e a cotação do pedido de gasto e do pedido de complemento
// obedecem à resposta da API; o site não decide quem precisa indicar.

const BIA = { id: 'u-1', nome: 'Bia Diretora' }
const CARLOS = { id: 'u-2', nome: 'Carlos Tesoureiro' }
const DORA = { id: 'u-3', nome: 'Dora Fiscal' }
const ELIANE = { id: 'u-4', nome: 'Eliane Fiscal' }

const SESSAO = {
  'GET /acesso/sessao/': { usuario: ADMIN },
  ...SEM_GOOGLE,
  'GET /notificacoes/resumo/': { nao_lidas: 0, mais_recente_id: null },
}

function referencias(precisaIndicar: boolean) {
  return {
    categorias_saida: [{ id: 'cat-s1', nome: 'Transporte' }],
    categorias_entrada: [],
    setores: [{ id: 'set-1', nome: 'Logística' }],
    // A lista antiga: a tela não pode mais montar o campo com ela.
    aprovadores_gastos: [BIA, CARLOS, DORA],
    diretores_ativos: [BIA, CARLOS, DORA, ELIANE],
    precisa_indicar_aprovador: precisaIndicar,
    aprovadores_elegiveis: precisaIndicar ? [DORA, ELIANE] : [],
  }
}

const COTACAO = (id: string) => [
  201,
  { id, nome: 'cot.pdf', mime: 'application/pdf', tamanho: 40, criada_em: '2026-11-15T10:00:00Z' },
]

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

function arquivo(nome: string) {
  return new File(['%PDF-1.4'], nome, { type: 'application/pdf' })
}

async function preencherGasto(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText('Descrição geral'), 'Viagem sub-20')
  await screen.findByRole('option', { name: 'Transporte' })
  await user.selectOptions(screen.getByLabelText('Categoria de saída'), 'cat-s1')
  await user.selectOptions(screen.getByLabelText('Setor'), 'set-1')
  await user.type(screen.getByLabelText('Descrição do item 1'), 'Ônibus')
  await user.type(screen.getByLabelText('Valor do item 1 (R$)'), '250.00')
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('aprovador indicado no pedido de gasto', () => {
  it('não mostra o campo nem envia o aprovador quando a API não exige a indicação', async () => {
    const chamadas = simularApi({
      ...SESSAO,
      'GET /financeiro/referencias-gastos/': referencias(false),
      'POST /financeiro/gastos/': [201, { id: 'sol-1' }],
      'GET /aprovacoes/solicitacoes/sol-1/': [404, { error: { code: 'NOT_FOUND', message: 'x' } }],
    })
    const user = userEvent.setup()

    abrir('/gastos/novo')
    await preencherGasto(user)

    expect(screen.queryByLabelText(/Aprovador indicado/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Enviar solicitação' }))

    await waitFor(() => expect(corposDe(chamadas, '/financeiro/gastos/')).toHaveLength(1))
    expect(corposDe(chamadas, '/financeiro/gastos/')[0]).not.toHaveProperty('aprovador_indicado_id')
  })

  it('mostra o campo obrigatório com os elegíveis da API quando ela exige a indicação', async () => {
    const chamadas = simularApi({
      ...SESSAO,
      'GET /financeiro/referencias-gastos/': referencias(true),
      'POST /financeiro/gastos/': [201, { id: 'sol-1' }],
      'GET /aprovacoes/solicitacoes/sol-1/': [404, { error: { code: 'NOT_FOUND', message: 'x' } }],
    })
    const user = userEvent.setup()

    abrir('/gastos/novo')
    await preencherGasto(user)

    const campo = await screen.findByLabelText('Aprovador indicado')
    expect(campo).toBeRequired()
    const opcoes = within(campo).getAllByRole('option').map((o) => o.textContent)
    expect(opcoes).toContain('Dora Fiscal')
    expect(opcoes).toContain('Eliane Fiscal')
    expect(opcoes).not.toContain('Carlos Tesoureiro')
    expect(opcoes).not.toContain('Qualquer aprovador')
    expect(screen.queryByLabelText('Aprovador indicado (opcional)')).not.toBeInTheDocument()

    await user.selectOptions(campo, 'u-4')
    await user.click(screen.getByRole('button', { name: 'Enviar solicitação' }))

    await waitFor(() => expect(corposDe(chamadas, '/financeiro/gastos/')).toHaveLength(1))
    expect(corposDe(chamadas, '/financeiro/gastos/')[0]).toMatchObject({ aprovador_indicado_id: 'u-4' })
  })
})

describe('cotação do pedido de gasto', () => {
  async function abrirComFalhaNaPrimeira() {
    let tentativas = 0
    let cotacoes = 0
    const chamadas = simularApi({
      ...SESSAO,
      'GET /financeiro/referencias-gastos/': referencias(false),
      'POST /financeiro/cotacoes/': () => {
        cotacoes += 1
        return COTACAO(`cot-${cotacoes}`)
      },
      'POST /financeiro/gastos/': () => {
        tentativas += 1
        return tentativas === 1 ? erro(422, 'ITENS_INVALIDOS', 'Itens inválidos.') : [201, { id: 'sol-1' }]
      },
      'GET /aprovacoes/solicitacoes/sol-1/': [404, { error: { code: 'NOT_FOUND', message: 'x' } }],
    })
    const user = userEvent.setup()
    abrir('/gastos/novo')
    await preencherGasto(user)
    return { chamadas, user }
  }

  it('envia a cotação uma vez só e a reaproveita na nova tentativa com o mesmo arquivo', async () => {
    const { chamadas, user } = await abrirComFalhaNaPrimeira()
    await user.upload(screen.getByLabelText('Cotação (PDF ou imagem, opcional)'), arquivo('cot.pdf'))

    await user.click(screen.getByRole('button', { name: 'Enviar solicitação' }))
    await waitFor(() => expect(corposDe(chamadas, '/financeiro/gastos/')).toHaveLength(1))
    await screen.findByRole('alert')
    await user.click(screen.getByRole('button', { name: 'Enviar solicitação' }))
    await waitFor(() => expect(corposDe(chamadas, '/financeiro/gastos/')).toHaveLength(2))

    expect(corposDe(chamadas, '/financeiro/cotacoes/')).toHaveLength(1)
    const ids = corposDe(chamadas, '/financeiro/gastos/').map((c) => (c as { cotacao_id: string }).cotacao_id)
    expect(ids).toEqual(['cot-1', 'cot-1'])
  })

  it('envia a cotação de novo quando o arquivo é trocado', async () => {
    const { chamadas, user } = await abrirComFalhaNaPrimeira()
    const campo = screen.getByLabelText('Cotação (PDF ou imagem, opcional)')
    await user.upload(campo, arquivo('cot.pdf'))
    await user.click(screen.getByRole('button', { name: 'Enviar solicitação' }))
    await screen.findByRole('alert')

    await user.upload(campo, arquivo('outra.pdf'))
    await user.click(screen.getByRole('button', { name: 'Enviar solicitação' }))
    await waitFor(() => expect(corposDe(chamadas, '/financeiro/gastos/')).toHaveLength(2))

    expect(corposDe(chamadas, '/financeiro/cotacoes/')).toHaveLength(2)
    const ids = corposDe(chamadas, '/financeiro/gastos/').map((c) => (c as { cotacao_id: string }).cotacao_id)
    expect(ids).toEqual(['cot-1', 'cot-2'])
  })

  it('descarta a cotação guardada quando o arquivo é removido', async () => {
    const { chamadas, user } = await abrirComFalhaNaPrimeira()
    const campo = screen.getByLabelText('Cotação (PDF ou imagem, opcional)')
    await user.upload(campo, arquivo('cot.pdf'))
    await user.click(screen.getByRole('button', { name: 'Enviar solicitação' }))
    await screen.findByRole('alert')

    await user.upload(campo, [])
    await user.click(screen.getByRole('button', { name: 'Enviar solicitação' }))
    await waitFor(() => expect(corposDe(chamadas, '/financeiro/gastos/')).toHaveLength(2))

    expect(corposDe(chamadas, '/financeiro/cotacoes/')).toHaveLength(1)
    expect(corposDe(chamadas, '/financeiro/gastos/')[1]).toMatchObject({ cotacao_id: null })
  })
})

describe('aprovador indicado no pedido de complemento', () => {
  const SAIDA = {
    id: 's-5',
    solicitacao_id: 'sol-s-5',
    versao_aprovada: 1,
    solicitante: BIA,
    categoria_id: 'cat-s1',
    categoria_nome: 'Transporte',
    setor_id: 'set-1',
    setor_nome: 'Logística',
    evento_id: null,
    descricao: 'Fretamento s-5',
    valor_aprovado: '500.00',
    valor_aprovado_total: '500.00',
    total_enviado: '500.00',
    total_gasto: null,
    total_devolvido_validado: '0.00',
    total_devolvido_pendente: '0.00',
    valor_nao_reembolsado: '0.00',
    situacao: 'EM_CONFERENCIA',
    em_atraso: false,
    tem_complemento_aprovado_para_enviar: false,
    tem_complemento_em_andamento: false,
    primeiro_envio_em: null,
    criada_em: '2026-11-10T10:00:00-03:00',
    atualizada_em: '2026-11-10T10:00:00-03:00',
    itens: [{ descricao: 'Ônibus ida e volta', valor: '500.00' }],
    liquidacao_justificativa: '',
    liquidada_por: null,
    liquidada_em: null,
    cancelada_em: null,
    cotacao: null,
    envios: [],
    prestacoes: [],
    devolucoes: [],
    complementos: [],
    estorno: null,
    acoes: ['pedir_complemento'],
  }

  function abrirSaida(precisaIndicar: boolean) {
    const chamadas = simularApi({
      ...SESSAO,
      'GET /financeiro/referencias-gastos/': referencias(precisaIndicar),
      'GET /financeiro/saidas/s-5/': SAIDA,
      'GET /financeiro/saidas/s-5/historico/': [],
      'POST /financeiro/saidas/s-5/complementos/': [201, { id: 'cmp-1', solicitacao_id: 'sol-cmp-1' }],
    })
    abrir('/saidas/s-5')
    return chamadas
  }

  async function preencherComplemento(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole('button', { name: 'Pedir complemento' }))
    const form = screen.getByRole('form', { name: 'Pedir complemento' })
    await user.type(within(form).getByLabelText('Descrição do item 1'), 'Diferença diesel')
    await user.type(within(form).getByLabelText('Valor do item 1 (R$)'), '30.00')
    return form
  }

  it('não mostra o campo nem envia o aprovador quando a API não exige a indicação', async () => {
    const chamadas = abrirSaida(false)
    const user = userEvent.setup()

    const form = await preencherComplemento(user)
    await waitFor(() => expect(within(form).getByRole('button', { name: 'Confirmar' })).toBeEnabled())
    expect(within(form).queryByLabelText(/Aprovador indicado/)).not.toBeInTheDocument()
    await user.click(within(form).getByRole('button', { name: 'Confirmar' }))

    await waitFor(() => expect(corposDe(chamadas, '/financeiro/saidas/s-5/complementos/')).toHaveLength(1))
    expect(corposDe(chamadas, '/financeiro/saidas/s-5/complementos/')[0]).not.toHaveProperty(
      'aprovador_indicado_id',
    )
  })

  it('mostra o campo obrigatório com os elegíveis da API e envia o aprovador escolhido', async () => {
    const chamadas = abrirSaida(true)
    const user = userEvent.setup()

    const form = await preencherComplemento(user)
    const campo = await within(form).findByLabelText('Aprovador indicado')
    expect(campo).toBeRequired()
    const opcoes = within(campo).getAllByRole('option').map((o) => o.textContent)
    expect(opcoes).toContain('Dora Fiscal')
    expect(opcoes).toContain('Eliane Fiscal')
    expect(opcoes).not.toContain('Carlos Tesoureiro')
    expect(opcoes).not.toContain('Qualquer aprovador')

    await user.selectOptions(campo, 'u-3')
    await user.click(within(form).getByRole('button', { name: 'Confirmar' }))

    await waitFor(() => expect(corposDe(chamadas, '/financeiro/saidas/s-5/complementos/')).toHaveLength(1))
    expect(corposDe(chamadas, '/financeiro/saidas/s-5/complementos/')[0]).toMatchObject({
      aprovador_indicado_id: 'u-3',
    })
  })
})
