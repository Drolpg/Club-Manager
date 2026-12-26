import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir } from './test/abrir'
import { erro, simularApi } from './test/api'
import {
  AGORA,
  BIA,
  COMO_ADMIN,
  MENSALIDADE,
  REFERENCIAS_DE_GASTOS,
  VAZIA,
  detalheDaSaida,
  evento,
} from './test/dados'

// O resultado de um envio aparece junto do botão que o mandou. A lista
// de opções que faltou dá para pedir de novo.

const RECUSA = 'Não deu para gravar.'
const recusar = () => erro(409, 'FALHA_DE_TESTE', RECUSA)

function semCorpoDeArquivo() {
  // O envio leva o comprovante, que o servidor simulado não lê.
  const responder = fetch
  vi.stubGlobal('fetch', (url: string, init: RequestInit = {}) =>
    responder(url, init.body instanceof FormData ? { ...init, body: undefined } : init),
  )
}

const DAS_ENTRADAS = {
  ...COMO_ADMIN,
  'GET /financeiro/categorias/?natureza=ENTRADA': [MENSALIDADE],
  'GET /financeiro/entradas/resumo/': { quantidade: 0, total: '0.00' },
  'GET /financeiro/entradas/?limite=20': VAZIA,
}
const DAS_RECORRENCIAS = {
  ...COMO_ADMIN,
  'GET /financeiro/categorias/?natureza=ENTRADA': [MENSALIDADE],
  'GET /financeiro/pessoas/?finalidade=devedor': [BIA],
  'GET /financeiro/pessoas/?finalidade=suspensao': [BIA],
  'GET /financeiro/recorrencias/': [],
  'GET /financeiro/suspensoes/': [],
}

afterEach(() => vi.unstubAllGlobals())

describe('resultado junto do formulário', () => {
  it.each([
    {
      caminho: '/entradas',
      rotas: DAS_ENTRADAS,
      envio: 'POST /financeiro/entradas/',
      formulario: 'Registrar entrada',
      botao: 'Registrar entrada',
      feito: 'Entrada registrada.',
      preencher: async () => undefined,
    },
    {
      caminho: '/recorrencias',
      rotas: DAS_RECORRENCIAS,
      envio: 'POST /financeiro/recorrencias/',
      formulario: 'Nova recorrência',
      botao: 'Criar recorrência',
      feito: 'Recorrência criada.',
      preencher: async (formulario: HTMLElement) => {
        await within(formulario).findByRole('option', { name: 'Bia Diretora' })
        await userEvent.selectOptions(within(formulario).getByLabelText('Devedor'), 'u-1')
      },
    },
    {
      caminho: '/recorrencias',
      rotas: DAS_RECORRENCIAS,
      envio: 'POST /financeiro/suspensoes/',
      formulario: 'Nova suspensão',
      botao: 'Suspender',
      feito: 'Suspensão criada.',
      preencher: async (formulario: HTMLElement) => {
        await within(formulario).findByRole('option', { name: 'Bia Diretora' })
        await userEvent.selectOptions(within(formulario).getByLabelText('Diretor'), 'u-1')
      },
    },
  ])('$formulario: a recusa e o sucesso', async (caso) => {
    let falha = true
    simularApi({ ...caso.rotas, [caso.envio]: () => (falha ? recusar() : [201, {}]) })
    semCorpoDeArquivo()
    abrir(caso.caminho)
    const elemento = await screen.findByRole('form', { name: caso.formulario })
    const formulario = within(elemento)
    await caso.preencher(elemento)
    await userEvent.click(formulario.getByRole('button', { name: caso.botao }))
    expect(await formulario.findByRole('alert')).toHaveTextContent(RECUSA)
    expect(screen.getAllByText(RECUSA)).toHaveLength(1)
    falha = false
    await userEvent.click(formulario.getByRole('button', { name: caso.botao }))
    expect(await formulario.findByText(caso.feito)).toHaveAttribute('role', 'status')
    expect(screen.queryByText(RECUSA)).not.toBeInTheDocument()
  })

  it('Pedir gasto: a recusa fica junto do botão', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS,
      'POST /financeiro/gastos/': recusar,
    })
    abrir('/gastos/novo')
    const formulario = within(await screen.findByRole('form', { name: 'Nova solicitação de gasto' }))
    await userEvent.click(formulario.getByRole('button', { name: 'Enviar solicitação' }))
    expect(await formulario.findByRole('alert')).toHaveTextContent(RECUSA)
  })
})

describe('decisão de uma entrada', () => {
  it('diz que a entrada foi validada', async () => {
    const entrada = {
      id: 'ent-1',
      tipo: 'SEM_DEVEDOR',
      categoria_id: 'cat-1',
      categoria_nome: 'Diversos',
      saida_id: null,
      valor: '40.00',
      data: '2026-11-05',
      origem: 'Rifa',
      evidencia_texto: '',
      comprovante_disponivel: false,
      comprovante_nome: '',
      registrada_por: BIA,
      situacao: 'EM_VALIDACAO',
      decidido_por: null,
      motivo_texto: '',
      decisao_texto: '',
      registrada_em: AGORA,
      decidido_em: null,
      estorno: null,
      acoes: ['validar'],
    }
    simularApi({
      ...DAS_ENTRADAS,
      'GET /financeiro/entradas/?limite=20': { itens: [entrada], tem_mais: false },
      'GET /aprovacoes/motivos/?tipo_de_decisao=financeiro.entrada_validar': [],
      'POST /financeiro/entradas/ent-1/validar/': {},
    })
    abrir('/entradas')
    await userEvent.click(await screen.findByRole('button', { name: 'Validar' }))
    const formulario = within(await screen.findByRole('form', { name: 'Validar entrada' }))
    await userEvent.click(formulario.getByRole('button', { name: 'Confirmar' }))
    expect(await screen.findByText('Entrada validada.')).toHaveAttribute('role', 'status')
  })
})

describe('listas dos formulários que não carregaram', () => {
  it.each([
    { nome: 'pedir gasto', caminho: '/gastos/novo', rotas: {}, rota: 'GET /financeiro/referencias-gastos/' },
    {
      nome: 'propor evento',
      caminho: '/eventos/novo',
      rotas: {},
      rota: 'GET /eventos/referencias/',
      resposta: {
        categorias: [{ id: 'cat-1', nome: 'Transporte' }],
        precisa_indicar_aprovador: false,
        aprovadores_elegiveis: [],
      },
    },
    {
      nome: 'abrir orçamento',
      caminho: '/eventos/ev-1',
      rotas: {
        'GET /eventos/ev-1/': evento(),
        'GET /eventos/ev-1/historico/': [],
        'GET /aprovacoes/solicitacoes/sol-1/': { id: 'sol-1', situacao: 'APROVADA', versoes: [] },
      },
      rota: 'GET /financeiro/referencias-gastos/',
    },
  ])('$nome: dá para tentar de novo, sem perder o digitado', async (caso) => {
    let falha = true
    simularApi({
      ...COMO_ADMIN,
      ...caso.rotas,
      [caso.rota]: () => (falha ? recusar() : (caso.resposta ?? REFERENCIAS_DE_GASTOS)),
    })
    abrir(caso.caminho)
    const tentar = await screen.findByRole('button', { name: 'Tentar de novo' })
    const [primeiro] = within(screen.getByRole('form')).getAllByRole('textbox')
    await userEvent.type(primeiro, 'abc')
    falha = false
    await userEvent.click(tentar)
    expect(await screen.findByRole('option', { name: 'Transporte' })).toBeInTheDocument()
    expect((primeiro as HTMLInputElement).value).toMatch(/abc$/)
    expect(screen.queryByText(RECUSA)).not.toBeInTheDocument()
  })

  it('complemento: o Confirmar volta depois da nova tentativa', async () => {
    let falha = true
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/saidas/s-1/': detalheDaSaida('s-1', { acoes: ['pedir_complemento'] }),
      'GET /financeiro/saidas/s-1/historico/': [],
      'GET /financeiro/referencias-gastos/': () => (falha ? recusar() : REFERENCIAS_DE_GASTOS),
    })
    abrir('/saidas/s-1')
    await userEvent.click(await screen.findByRole('button', { name: 'Pedir complemento' }))
    const formulario = within(screen.getByRole('form', { name: 'Pedir complemento' }))
    const tentar = await formulario.findByRole('button', { name: 'Tentar de novo' })
    expect(formulario.getByRole('button', { name: 'Confirmar' })).toBeDisabled()
    falha = false
    await userEvent.click(tentar)
    await waitFor(() => expect(formulario.getByRole('button', { name: 'Confirmar' })).toBeEnabled())
  })

  it('documentos: as categorias que não vieram são ditas e podem ser pedidas de novo', async () => {
    let falha = true
    simularApi({
      ...COMO_ADMIN,
      'GET /comunicacao/documentos/': VAZIA,
      'GET /comunicacao/categorias/': () =>
        falha ? recusar() : [{ id: 'cat-1', nome: 'Regras', ativa: true }],
    })
    abrir('/documentos')
    await screen.findByText('Não foi possível carregar as categorias.')
    falha = false
    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    const formulario = within(screen.getByRole('form', { name: 'Enviar documento' }))
    expect(await formulario.findByRole('option', { name: 'Regras' })).toBeInTheDocument()
  })
})
