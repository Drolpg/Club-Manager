import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import {
  apiFinanceiroFalsa,
  CATEGORIA_MENSALIDADE,
  CATEGORIA_UNIFORME,
  CHAVE_PIX_PADRAO,
  detalheDaCobranca,
  PESSOA_ANA,
  PESSOA_BRUNO,
  PESSOA_CARLA,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('expo-clipboard', () => jest.requireActual('@/test/comprovantesFalsos').clipboardFalso)
jest.mock('expo-image-picker', () => jest.requireActual('@/test/comprovantesFalsos').imagePickerFalso)
jest.mock('expo-document-picker', () => jest.requireActual('@/test/comprovantesFalsos').documentPickerFalso)
jest.mock(
  'expo-image-manipulator',
  () => jest.requireActual('@/test/comprovantesFalsos').imageManipulatorFalso,
)
jest.mock(
  'expo-file-system',
  () => jest.requireActual('@/test/comprovantesFalsos').sistemaDeArquivosComEnviosFalso,
)

const CHAVE_PIX_SECUNDARIA = {
  ...CHAVE_PIX_PADRAO,
  id: '0190d000-0000-7000-8000-000000000002',
  chave: 'eventos@clube.example',
  nome_recebedor: 'Clube Eventos',
  padrao: false,
}

const COBRANCAS = 'GET /api/v1/financeiro/cobrancas/'
const CRIAR = 'POST /api/v1/financeiro/cobrancas/'
const CRIAR_LOTE = 'POST /api/v1/financeiro/cobrancas/lote/'
const PESSOAS = 'GET /api/v1/financeiro/pessoas/'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrirGestao(extras: Record<string, Responder> = {}) {
  const falsa = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      'GET /api/v1/financeiro/acoes/': () =>
        json(200, { acoes: ['ver_cobrancas', 'criar_cobranca', 'criar_cobrancas_em_lote'] }),
      [COBRANCAS]: () => json(200, { itens: [], tem_mais: false }),
      'GET /api/v1/financeiro/categorias/': () => json(200, [CATEGORIA_MENSALIDADE, CATEGORIA_UNIFORME]),
      'GET /api/v1/financeiro/chaves-pix/': () => json(200, [CHAVE_PIX_PADRAO, CHAVE_PIX_SECUNDARIA]),
      [PESSOAS]: () => json(200, [PESSOA_ANA, PESSOA_BRUNO, PESSOA_CARLA]),
      [CRIAR]: () => json(201, detalheDaCobranca()),
      [CRIAR_LOTE]: () => json(201, [detalheDaCobranca()]),
      ...extras,
    }),
  )
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
  await fireEvent.press(await screen.findByRole('tab', { name: 'Gestão' }))
  await screen.findByRole('button', { name: 'Nova cobrança' })
  return falsa
}

describe('nova cobrança e cobrança em lote', () => {
  it(
    'cria cobrança avulsa com devedor da API, valor e data convertidos e chave padrão ou outra',
    async () => {
    const falsa = await abrirGestao()
    await fireEvent.press(screen.getByRole('button', { name: 'Nova cobrança' }))
    expect(await screen.findByRole('header', { name: 'Nova cobrança' })).toBeOnTheScreen()

    await screen.findByText('Bruno Tesoureiro')
    const pedidoPessoas = falsa.pedidos.find((p) => p.rota === PESSOAS)
    expect(pedidoPessoas?.parametros.get('finalidade')).toBe('devedor')

    expect(screen.getByLabelText('Limite de inadimplência (dias)').props.value).toBe('30')
    await fireEvent.press(screen.getByText('Bruno Tesoureiro'))
    await fireEvent.press(screen.getByText('Uniforme'))
    await fireEvent.changeText(screen.getByLabelText('Descrição'), 'Camisa de jogo 2027')
    await fireEvent.changeText(screen.getByLabelText('Valor (R$)'), '189,90')
    await fireEvent.changeText(screen.getByLabelText('Vencimento'), '25/01/2027')

    const antesLista = falsa.pedidos.filter((p) => p.rota === COBRANCAS).length
    await fireEvent.press(screen.getByRole('button', { name: 'Criar cobrança' }))
    expect(await screen.findByText('Cobrança criada.')).toBeOnTheScreen()

    expect(falsa.pedidos.find((p) => p.rota === CRIAR)?.corpo).toEqual({
      devedor_id: PESSOA_BRUNO.id,
      categoria_id: CATEGORIA_UNIFORME.id,
      descricao: 'Camisa de jogo 2027',
      valor: '189.90',
      vencimento: '2027-01-25',
      limite_de_inadimplencia: 30,
      chave_pix_id: null,
    })

    // Segunda criação escolhendo outra chave Pix da lista
    await fireEvent.press(screen.getByText('Carla Secretaria'))
    await fireEvent.press(screen.getByText('Mensalidade'))
    await fireEvent.changeText(screen.getByLabelText('Descrição'), 'Taxa de torneio')
    await fireEvent.changeText(screen.getByLabelText('Valor (R$)'), '50,00')
    await fireEvent.changeText(screen.getByLabelText('Vencimento'), '10/02/2027')
    await fireEvent.press(screen.getByTestId(`chave-pix-${CHAVE_PIX_SECUNDARIA.id}`))
    await fireEvent.press(screen.getByRole('button', { name: 'Criar cobrança' }))

    await waitFor(() => expect(falsa.pedidos.filter((p) => p.rota === CRIAR)).toHaveLength(2))
    expect(falsa.pedidos.filter((p) => p.rota === CRIAR)[1]?.corpo).toMatchObject({
      chave_pix_id: CHAVE_PIX_SECUNDARIA.id,
    })

    // Voltar retorna à lista sem confirmação e a lista foi invalidada
    await fireEvent.press(screen.getByTestId('nova-cobranca-voltar'))
    await screen.findByRole('button', { name: 'Nova cobrança' })
    await waitFor(() => {
      expect(falsa.pedidos.filter((p) => p.rota === COBRANCAS).length).toBeGreaterThan(antesLista)
    })
  })

  it('mostra erro de campo em nova cobrança e Voltar pergunta antes de descartar', async () => {
    await abrirGestao({
      [CRIAR]: erroDaApi(400, 'VALIDATION_ERROR', 'Confira os campos', {
        vencimento: ['Informe uma data válida.'],
      }),
    })
    await fireEvent.press(screen.getByRole('button', { name: 'Nova cobrança' }))
    await fireEvent.press(await screen.findByText('Bruno Tesoureiro'))
    await fireEvent.press(screen.getByText('Mensalidade'))
    await fireEvent.changeText(screen.getByLabelText('Descrição'), 'Teste erro')
    await fireEvent.changeText(screen.getByLabelText('Valor (R$)'), '100,00')
    await fireEvent.changeText(screen.getByLabelText('Vencimento'), '99/99/2026')
    await fireEvent.press(screen.getByRole('button', { name: 'Criar cobrança' }))

    expect(await screen.findByText('Informe uma data válida.')).toBeOnTheScreen()
    expect(screen.getByLabelText('Descrição').props.value).toBe('Teste erro')

    await fireEvent.press(screen.getByTestId('nova-cobranca-voltar'))
    await fireEvent.press(await screen.findByTestId('descarte-confirmar'))
    expect(await screen.findByRole('button', { name: 'Nova cobrança' })).toBeOnTheScreen()
  })

  it('cria cobrança em lote para todas as pessoas com cargo ou por escolha múltipla', async () => {
    const falsa = await abrirGestao()
    await fireEvent.press(screen.getByRole('button', { name: 'Cobrança em lote' }))
    expect(await screen.findByRole('header', { name: 'Cobrança em lote' })).toBeOnTheScreen()

    await screen.findByText('Bruno Tesoureiro')
    await fireEvent.press(screen.getByTestId(`devedor-${PESSOA_BRUNO.id}`))
    await fireEvent.press(screen.getByTestId(`devedor-${PESSOA_CARLA.id}`))
    await fireEvent.press(screen.getByText('Mensalidade'))
    await fireEvent.changeText(screen.getByLabelText('Descrição'), 'Mensalidade janeiro')
    await fireEvent.changeText(screen.getByLabelText('Valor (R$)'), '120,00')
    await fireEvent.changeText(screen.getByLabelText('Vencimento'), '10/01/2027')

    const antesLista = falsa.pedidos.filter((p) => p.rota === COBRANCAS).length
    await fireEvent.press(screen.getByRole('button', { name: 'Criar em lote' }))
    expect(falsa.pedidos.filter((p) => p.rota === CRIAR_LOTE)).toHaveLength(0)
    expect(
      screen.getByText(/^Criar 2 cobranças de R\$\s120,00, uma para cada pessoa escolhida\. Total: R\$\s240,00\.$/),
    ).toBeOnTheScreen()
    await fireEvent.press(screen.getByTestId('lote-confirmar'))
    expect(await screen.findByText('Cobranças criadas.')).toBeOnTheScreen()

    expect(falsa.pedidos.find((p) => p.rota === CRIAR_LOTE)?.corpo).toEqual({
      todos_ativos_com_cargo: false,
      devedor_ids: [PESSOA_BRUNO.id, PESSOA_CARLA.id],
      categoria_id: CATEGORIA_MENSALIDADE.id,
      descricao: 'Mensalidade janeiro',
      valor: '120.00',
      vencimento: '2027-01-10',
      limite_de_inadimplencia: 30,
    })

    // Alterna para todas as pessoas ativas com cargo
    await fireEvent(
      screen.getByLabelText('Todas as pessoas ativas com cargo'),
      'valueChange',
      true,
    )
    await fireEvent.press(screen.getByText('Uniforme'))
    await fireEvent.changeText(screen.getByLabelText('Descrição'), 'Rateio diretoria')
    await fireEvent.changeText(screen.getByLabelText('Valor (R$)'), '80,00')
    await fireEvent.changeText(screen.getByLabelText('Vencimento'), '20/01/2027')
    await fireEvent.press(screen.getByRole('button', { name: 'Criar em lote' }))
    expect(screen.getByText(/^Criar uma cobrança de R\$\s80,00 para cada pessoa ativa com cargo\./)).toBeOnTheScreen()
    await fireEvent.press(screen.getByTestId('lote-confirmar'))

    await waitFor(() => expect(falsa.pedidos.filter((p) => p.rota === CRIAR_LOTE)).toHaveLength(2))
    expect(falsa.pedidos.filter((p) => p.rota === CRIAR_LOTE)[1]?.corpo).toEqual({
      todos_ativos_com_cargo: true,
      devedor_ids: [],
      categoria_id: CATEGORIA_UNIFORME.id,
      descricao: 'Rateio diretoria',
      valor: '80.00',
      vencimento: '2027-01-20',
      limite_de_inadimplencia: 30,
    })

    await fireEvent.press(screen.getByTestId('lote-cobrancas-voltar'))
    await screen.findByRole('button', { name: 'Cobrança em lote' })
    await waitFor(() => {
      expect(falsa.pedidos.filter((p) => p.rota === COBRANCAS).length).toBeGreaterThan(antesLista)
    })
  })

  it('mudar o lote depois de pedir a confirmação pede outra', async () => {
    const falsa = await abrirGestao()
    await fireEvent.press(screen.getByRole('button', { name: 'Cobrança em lote' }))
    await fireEvent.press(await screen.findByTestId(`devedor-${PESSOA_BRUNO.id}`))
    await fireEvent.press(screen.getByText('Mensalidade'))
    await fireEvent.changeText(screen.getByLabelText('Valor (R$)'), '120,00')
    await fireEvent.press(screen.getByRole('button', { name: 'Criar em lote' }))
    expect(screen.getByText(/^Criar 1 cobrança de R\$\s120,00, para a pessoa escolhida\.$/)).toBeOnTheScreen()

    await fireEvent.changeText(screen.getByLabelText('Valor (R$)'), '1200,00')
    expect(screen.queryByTestId('lote-confirmar')).toBeNull()

    await fireEvent.press(screen.getByRole('button', { name: 'Criar em lote' }))
    await fireEvent.press(screen.getByTestId('lote-fechar'))
    expect(screen.queryByTestId('lote-confirmar')).toBeNull()
    expect(falsa.pedidos.filter((p) => p.rota === CRIAR_LOTE)).toHaveLength(0)
  })

  it('sem rede bloqueia botões de criar e preserva o texto digitado', async () => {
    await abrirGestao()
    await fireEvent.press(screen.getByRole('button', { name: 'Nova cobrança' }))
    await fireEvent.press(await screen.findByText('Bruno Tesoureiro'))
    await fireEvent.press(screen.getByText('Mensalidade'))
    await fireEvent.changeText(screen.getByLabelText('Descrição'), 'Digitada antes de cair')

    await act(async () => definirRede(false))
    expect(screen.getByRole('button', { name: 'Criar cobrança' }).props.accessibilityState).toMatchObject({
      disabled: true,
    })
    expect(screen.getByLabelText('Descrição').props.value).toBe('Digitada antes de cair')

    await act(async () => definirRede(true))
    await fireEvent.press(screen.getByTestId('nova-cobranca-voltar'))
    await fireEvent.press(await screen.findByTestId('descarte-confirmar'))
    await fireEvent.press(await screen.findByRole('button', { name: 'Cobrança em lote' }))
    await fireEvent(
      await screen.findByLabelText('Todas as pessoas ativas com cargo'),
      'valueChange',
      true,
    )
    await fireEvent.press(screen.getByText('Mensalidade'))
    await fireEvent.changeText(screen.getByLabelText('Descrição'), 'Lote preservado')

    await act(async () => definirRede(false))
    expect(screen.getByRole('button', { name: 'Criar em lote' }).props.accessibilityState).toMatchObject({
      disabled: true,
    })
    expect(screen.getByLabelText('Descrição').props.value).toBe('Lote preservado')
  })
})
