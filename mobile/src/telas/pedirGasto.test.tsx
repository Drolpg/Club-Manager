import { fireEvent, screen, waitFor, within } from '@testing-library/react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import {
  CATEGORIA_MATERIAL,
  GASTOS,
  rotasDoFormulario,
  SETOR_BASE,
} from '@/test/formularioDoGastoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { rotasDeSaidas, saidaFalsa } from '@/test/saidasELancamentosFalso'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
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

const ACOES = 'GET /api/v1/financeiro/acoes/'
const INVALIDO = 'Um número válido é necessário.'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

function criarApi(acoes: string[] = ['ver_saidas', 'pedir_gasto'], extras: Record<string, Responder> = {}) {
  return apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      [ACOES]: () => json(200, { acoes }),
      ...rotasDeSaidas([saidaFalsa()]),
      ...rotasDoFormulario(extras),
    }),
  )
}

async function abrirSaidas(falsa: ReturnType<typeof apiFinanceiroFalsa>) {
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
  await fireEvent.press(await screen.findByRole('tab', { name: 'Saídas' }))
}

async function abrirFormulario(extras: Record<string, Responder> = {}) {
  const falsa = criarApi(undefined, extras)
  await abrirSaidas(falsa)
  await fireEvent.press(await screen.findByRole('button', { name: 'Pedir gasto' }))
  await screen.findByRole('radio', { name: CATEGORIA_MATERIAL.nome })
  return falsa
}

async function preencherBasico() {
  await fireEvent.changeText(screen.getByLabelText('Descrição geral'), 'Bolas de treino')
  await fireEvent.press(screen.getByRole('radio', { name: CATEGORIA_MATERIAL.nome }))
  await fireEvent.press(screen.getByRole('radio', { name: SETOR_BASE.nome }))
  await fireEvent.changeText(screen.getByLabelText('Descrição do item 1'), 'Bola oficial')
  await fireEvent.changeText(screen.getByLabelText('Valor do item 1 (R$)'), '1.300,50')
}

function corpoDoPedido(falsa: ReturnType<typeof apiFinanceiroFalsa>) {
  return falsa.pedidos.filter((p) => p.rota === GASTOS).at(-1)?.corpo
}

describe('pedir gasto (RF-073, RF-165, ADR-026)', () => {
  it('o botão aparece só com pedir_gasto nas ações gerais', async () => {
    await abrirSaidas(criarApi(['ver_saidas']))
    await screen.findByTestId('saidas-estornos')

    expect(screen.queryByRole('button', { name: 'Pedir gasto' })).toBeNull()
  })

  it('abre a tela com as categorias de saída e os setores da API, sem total', async () => {
    await abrirFormulario()

    expect(screen.getByRole('header', { name: 'Pedir gasto' })).toBeOnTheScreen()
    expect(screen.getByRole('radio', { name: 'Transporte' })).toBeOnTheScreen()
    expect(screen.getByRole('radio', { name: SETOR_BASE.nome })).toBeOnTheScreen()
    expect(screen.queryByText(/total/i)).toBeNull()
    expect(screen.queryByText('Aprovador indicado')).toBeNull()
  })

  it('envia o pedido com os valores em texto e troca a tela pela solicitação criada', async () => {
    const falsa = await abrirFormulario()
    await preencherBasico()
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar item' }))
    await fireEvent.changeText(screen.getByLabelText('Descrição do item 2'), 'Bomba de ar')
    await fireEvent.changeText(screen.getByLabelText('Valor do item 2 (R$)'), '50')

    await fireEvent.press(screen.getByRole('button', { name: 'Enviar solicitação' }))

    expect(await screen.findByTestId('detalhe-da-solicitacao')).toBeOnTheScreen()
    expect(corpoDoPedido(falsa)).toEqual({
      descricao: 'Bolas de treino',
      categoria_id: CATEGORIA_MATERIAL.id,
      setor_id: SETOR_BASE.id,
      itens: [
        { descricao: 'Bola oficial', valor: '1300.50' },
        { descricao: 'Bomba de ar', valor: '50' },
      ],
      cotacao_id: null,
    })
    expect(falsa.pedidos.some((p) => p.rota === 'POST /api/v1/financeiro/cotacoes/')).toBe(false)
    expect(screen.getAllByText('R$ 150,00').length).toBeGreaterThan(0)

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('button', { name: 'Pedir gasto' })).toBeOnTheScreen()
    expect(screen.queryByLabelText('Descrição geral')).toBeNull()
  })

  it('adiciona e remove itens pelos rótulos numerados, sem remover o último', async () => {
    await abrirFormulario()

    expect(screen.queryByRole('button', { name: 'Remover item 1' })).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar item' }))
    await fireEvent.changeText(screen.getByLabelText('Descrição do item 2'), 'Segundo')
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar item' }))
    await fireEvent.changeText(screen.getByLabelText('Descrição do item 3'), 'Terceiro')
    await fireEvent.press(screen.getByRole('button', { name: 'Remover item 2' }))

    expect(screen.getByLabelText('Descrição do item 2').props.value).toBe('Terceiro')
    expect(screen.queryByLabelText('Descrição do item 3')).toBeNull()
    expect(screen.getByLabelText('Descrição do item 1').props.maxLength).toBe(160)
    expect(screen.getByLabelText('Descrição geral').props.maxLength).toBe(200)
  })

  it('sem categoria e setor escolhidos, eles ficam fora do pedido e o erro da API vai ao campo', async () => {
    const falsa = await abrirFormulario({
      [GASTOS]: erroDaApi(400, 'VALIDATION_ERROR', 'Os dados enviados são inválidos.', {
        categoria_id: [{ message: 'Este campo é obrigatório.', code: 'required' }],
        setor_id: [{ message: 'Este campo é obrigatório.', code: 'required' }],
      }),
    })
    await fireEvent.changeText(screen.getByLabelText('Descrição geral'), 'Bolas')

    await fireEvent.press(screen.getByRole('button', { name: 'Enviar solicitação' }))

    expect(await screen.findAllByText('Este campo é obrigatório.')).toHaveLength(2)
    const corpo = corpoDoPedido(falsa) as Record<string, unknown>
    expect(corpo).not.toHaveProperty('categoria_id')
    expect(corpo).not.toHaveProperty('setor_id')
    expect(screen.getByText('Confira os campos destacados.')).toBeOnTheScreen()
  })

  it('o erro de formato vai abaixo do item, e o de regra abaixo da lista', async () => {
    let chamada = 0
    await abrirFormulario({
      [GASTOS]: () => {
        chamada += 1
        return chamada === 1
          ? json(400, {
              error: {
                code: 'VALIDATION_ERROR',
                message: 'Os dados enviados são inválidos.',
                details: { itens: { '0': { valor: [{ message: INVALIDO, code: 'invalid' }] } } },
              },
            })
          : json(400, {
              error: {
                code: 'VALIDATION_ERROR',
                message: 'Os dados enviados são inválidos.',
                details: { itens: ['Cada item precisa ter valor maior que zero.'] },
              },
            })
      },
    })
    await preencherBasico()

    await fireEvent.press(screen.getByRole('button', { name: 'Enviar solicitação' }))
    const item = await screen.findByTestId('gasto-item-1')
    expect(await within(item).findByText('Um número válido é necessário.')).toBeOnTheScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Enviar solicitação' }))
    const lista = await screen.findByTestId('gasto-itens')
    expect(await within(lista).findByText('Cada item precisa ter valor maior que zero.')).toBeOnTheScreen()
    expect(screen.queryByText('Um número válido é necessário.')).toBeNull()
  })

  it('um 422 mostra o texto da API e mantém o formulário', async () => {
    await abrirFormulario({
      [GASTOS]: erroDaApi(422, 'APROVADOR_NAO_INDICADO', 'Indique outro diretor para decidir este pedido.'),
    })
    await preencherBasico()

    await fireEvent.press(screen.getByRole('button', { name: 'Enviar solicitação' }))

    expect(await screen.findByText('Indique outro diretor para decidir este pedido.')).toBeOnTheScreen()
    expect(screen.getByLabelText('Descrição geral').props.value).toBe('Bolas de treino')
  })

  it('um 403 mostra o texto e reconsulta as ações gerais', async () => {
    const falsa = await abrirFormulario({ [GASTOS]: erroDaApi(403, 'PERMISSION_DENIED') })
    await preencherBasico()
    const antes = falsa.pedidos.filter((p) => p.rota === ACOES).length

    await fireEvent.press(screen.getByRole('button', { name: 'Enviar solicitação' }))

    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(falsa.pedidos.filter((p) => p.rota === ACOES).length).toBeGreaterThan(antes))
  })
})
