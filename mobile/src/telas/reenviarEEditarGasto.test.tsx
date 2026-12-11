import { fireEvent, screen, waitFor, within } from '@testing-library/react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import {
  abrirDetalhe,
  ACOES,
  apiDoDetalhe,
  comando,
  CONTEUDO_DO_GASTO,
  DETALHE,
  pedidosDe,
  versao,
} from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { referenciasDoGasto } from '@/test/formularioDoGastoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const REFERENCIAS = 'GET /api/v1/financeiro/referencias-gastos/'
const CATEGORIA = { id: CONTEUDO_DO_GASTO.categoria_id, nome: 'Material esportivo' }
const OUTRA_CATEGORIA = { id: '0190a0b0-0000-7000-8000-00000000c009', nome: 'Transporte' }
const SETOR = { id: CONTEUDO_DO_GASTO.setor_id, nome: 'Futebol' }
const SAIDA_DE_ORIGEM = '0190d000-0000-7000-8000-000000000001'
const ATUALIZADA = 'Pronto: a solicitação foi atualizada.'
const NO_SITE = 'Para reenviar ou editar esta solicitação, use o site.'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

function api(
  acoes: string[],
  conteudo: unknown = CONTEUDO_DO_GASTO,
  extras: Record<string, Responder> = {},
) {
  return apiDoDetalhe(
    {
      situacao: acoes.includes('editar') ? 'APROVADA' : 'CONTESTADA',
      tipo_nome: 'Solicitação de gasto',
      versoes: [versao({ conteudo, resumo: 'Bolas de treino' })],
      acoes,
    },
    {
      [REFERENCIAS]: () =>
        json(200, referenciasDoGasto({ categorias_saida: [CATEGORIA, OUTRA_CATEGORIA], setores: [SETOR] })),
      [comando('reenviar')]: () => json(200, {}),
      [comando('editar')]: () => json(200, {}),
      ...extras,
    },
  )
}

async function abrirAcao(falsa: ReturnType<typeof api>, rotulo: string) {
  await abrirDetalhe(falsa)
  await fireEvent.press(await screen.findByRole('button', { name: rotulo }))
  await screen.findByLabelText('Descrição do item 1')
}

function corpo(falsa: ReturnType<typeof api>, acao: string) {
  return pedidosDe(falsa, comando(acao)).at(-1)?.corpo as Record<string, unknown> | undefined
}

describe('reenviar e editar a solicitação de gasto (RF-163, RF-039, RF-041)', () => {
  it('com conteúdo de gasto, os botões vêm na ordem da API, sem o texto que levava ao site', async () => {
    await abrirDetalhe(api(['editar', 'cancelar']))
    const cartao = within(await screen.findByTestId('acoes-da-solicitacao'))

    expect(cartao.getAllByRole('button').map((botao) => botao.props.accessibilityLabel)).toEqual([
      'Editar',
      'Cancelar',
    ])
    expect(screen.queryByText(NO_SITE)).toBeNull()
  })

  it('conteúdo sem a forma do gasto continua levando ao site', async () => {
    await abrirDetalhe(api(['reenviar'], { descricao: 'Pedido de teste', valor: '150.00' }))

    expect(await screen.findByText(NO_SITE)).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Reenviar' })).toBeNull()
  })

  it('o formulário abre com a versão atual e a cotação mantida', async () => {
    await abrirAcao(api(['reenviar']), 'Reenviar')

    expect(screen.getByLabelText('Descrição geral').props.value).toBe('Bolas de treino')
    expect(screen.getByRole('radio', { name: CATEGORIA.nome }).props.accessibilityState.checked).toBe(true)
    expect(screen.getByRole('radio', { name: SETOR.nome }).props.accessibilityState.checked).toBe(true)
    expect(screen.getByLabelText('Descrição do item 1').props.value).toBe('Bola oficial')
    expect(screen.getByLabelText('Valor do item 1 (R$)').props.value).toBe('100,00')
    expect(screen.getByLabelText('Valor do item 2 (R$)').props.value).toBe('50,00')
    expect(screen.getByText('Cotação mantida: cotacao.pdf')).toBeOnTheScreen()
    expect(screen.queryByText('Tirar foto')).toBeNull()
    expect(screen.queryByText('Aprovador indicado')).toBeNull()
    expect(screen.queryByLabelText('Justificativa (opcional)')).toBeNull()
  })

  it('reenviar manda o conteúdo com a cotação da versão e mostra o texto do A5', async () => {
    const falsa = api(['reenviar'])
    await abrirAcao(falsa, 'Reenviar')
    const detalhes = pedidosDe(falsa, DETALHE).length
    await fireEvent.changeText(screen.getByLabelText('Valor do item 2 (R$)'), '60,00')
    await fireEvent.press(screen.getByRole('radio', { name: OUTRA_CATEGORIA.nome }))

    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText(ATUALIZADA)).toBeOnTheScreen()
    expect(corpo(falsa, 'reenviar')).toEqual({
      conteudo: {
        descricao: 'Bolas de treino',
        categoria_id: OUTRA_CATEGORIA.id,
        setor_id: SETOR.id,
        itens: [
          { descricao: 'Bola oficial', valor: '100.00' },
          { descricao: 'Bomba de ar', valor: '60.00' },
        ],
        cotacao_id: CONTEUDO_DO_GASTO.cotacao_id,
      },
    })
    await waitFor(() => expect(pedidosDe(falsa, DETALHE).length).toBeGreaterThan(detalhes))
  })

  it('editar manda o conteúdo e a justificativa', async () => {
    const falsa = api(['editar'])
    await abrirAcao(falsa, 'Editar')
    await fireEvent.changeText(screen.getByLabelText('Justificativa (opcional)'), 'Preço subiu.')

    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    await screen.findByText(ATUALIZADA)
    expect(corpo(falsa, 'editar')).toMatchObject({
      conteudo: { descricao: 'Bolas de treino', cotacao_id: CONTEUDO_DO_GASTO.cotacao_id },
      justificativa: 'Preço subiu.',
    })
  })

  it('num complemento, categoria e setor ficam ocultos e vão os da versão, com a origem', async () => {
    const falsa = api(['reenviar'], { ...CONTEUDO_DO_GASTO, saida_origem_id: SAIDA_DE_ORIGEM })
    await abrirAcao(falsa, 'Reenviar')

    expect(screen.queryByText('Categoria de saída')).toBeNull()
    expect(screen.queryAllByRole('radio')).toHaveLength(0)
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    await screen.findByText(ATUALIZADA)
    expect(corpo(falsa, 'reenviar')?.conteudo).toMatchObject({
      categoria_id: CATEGORIA.id,
      setor_id: SETOR.id,
      saida_origem_id: SAIDA_DE_ORIGEM,
    })
  })

  it('uma categoria que não está mais ativa começa sem escolha e não vai no conteúdo', async () => {
    const falsa = api(['reenviar'], CONTEUDO_DO_GASTO, {
      [REFERENCIAS]: () =>
        json(200, referenciasDoGasto({ categorias_saida: [OUTRA_CATEGORIA], setores: [SETOR] })),
      [comando('reenviar')]: erroDaApi(400, 'VALIDATION_ERROR', 'Os dados enviados são inválidos.', {
        categoria_id: ['Escolha uma categoria de saída ativa.'],
      }),
    })
    await abrirAcao(falsa, 'Reenviar')

    const outra = screen.getByRole('radio', { name: OUTRA_CATEGORIA.nome })
    expect(outra.props.accessibilityState.checked).toBe(false)
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('Escolha uma categoria de saída ativa.')).toBeOnTheScreen()
    expect(corpo(falsa, 'reenviar')?.conteudo).not.toHaveProperty('categoria_id')
  })

  it('o erro de um item vai abaixo dele', async () => {
    const falsa = api(['reenviar'], CONTEUDO_DO_GASTO, {
      [comando('reenviar')]: () =>
        json(400, {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Os dados enviados são inválidos.',
            details: { itens: ['Cada item precisa ter valor maior que zero.'] },
          },
        }),
    })
    await abrirAcao(falsa, 'Reenviar')

    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    const lista = await screen.findByTestId('versao-itens')
    expect(await within(lista).findByText('Cada item precisa ter valor maior que zero.')).toBeOnTheScreen()
  })

  it('um 422 mostra o texto da API e consulta o detalhe de novo', async () => {
    const falsa = api(['editar'], CONTEUDO_DO_GASTO, {
      [comando('editar')]: erroDaApi(
        422,
        'NAO_PODE_EDITAR',
        'Só se edita uma solicitação aprovada, antes de a execução começar.',
      ),
    })
    await abrirAcao(falsa, 'Editar')
    const detalhes = pedidosDe(falsa, DETALHE).length

    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    expect(
      await screen.findByText('Só se edita uma solicitação aprovada, antes de a execução começar.'),
    ).toBeOnTheScreen()
    await waitFor(() => expect(pedidosDe(falsa, DETALHE).length).toBeGreaterThan(detalhes))
  })

  it('um 403 mostra o texto e reconsulta as ações gerais das aprovações', async () => {
    const falsa = api(['reenviar'], CONTEUDO_DO_GASTO, {
      [comando('reenviar')]: erroDaApi(403, 'PERMISSION_DENIED'),
    })
    await abrirAcao(falsa, 'Reenviar')
    const acoes = pedidosDe(falsa, ACOES).length

    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(pedidosDe(falsa, ACOES).length).toBeGreaterThan(acoes))
  })
})
