import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  detalheDaSaidaFalso,
  rotasDoDetalheDaSaida,
  SAIDA_ID,
  type DetalheDaSaidaFalso,
} from '@/test/saidasELancamentosFalso'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock(
  'expo-file-system',
  () => jest.requireActual('@/test/comprovantesFalsos').sistemaDeArquivosComEnviosFalso,
)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const DETALHE = `GET /api/v1/financeiro/saidas/${SAIDA_ID}/`
const ACOES_GERAIS = 'GET /api/v1/financeiro/acoes/'
const MOTIVOS = 'GET /api/v1/aprovacoes/motivos/'
const MOTIVO = { id: '0190a100-0000-7000-8000-0000000000a6', texto: 'Nota sem valor legível' }
const DEVOLVER_PRESTACAO = `POST /api/v1/financeiro/saidas/${SAIDA_ID}/devolver-prestacao/`
const LIQUIDAR = `POST /api/v1/financeiro/saidas/${SAIDA_ID}/liquidar/`
const ESTORNAR = `POST /api/v1/financeiro/saidas/${SAIDA_ID}/estornar/`

function contar(falsa: ReturnType<typeof apiFinanceiroFalsa>, rota: string): number {
  return falsa.pedidos.filter((p) => p.rota === rota).length
}

async function abrirDetalhe(saida: DetalheDaSaidaFalso, extras: Record<string, Responder> = {}) {
  const falsa = apiFinanceiroFalsa(rotasBaseFinanceiro({ ...rotasDoDetalheDaSaida(saida), ...extras }))
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(`/saida/${SAIDA_ID}`))
  return falsa
}

function rotulosDosBotoes(): string[] {
  return within(screen.getByTestId('acoes-da-saida'))
    .getAllByRole('button')
    .map((botao) => String(botao.props.accessibilityLabel))
}

describe('ações da saída (RNF-16, ADR-026)', () => {
  it('mostra exatamente os botões de acoes, na ordem da API', async () => {
    await abrirDetalhe(
      detalheDaSaidaFalso({
        acoes: [
          'estornar',
          'liquidar',
          'devolver_sobra',
          'devolver_prestacao',
          'prestar_contas',
          'enviar_recurso',
        ],
      }),
    )

    await screen.findByTestId('acoes-da-saida')
    expect(rotulosDosBotoes()).toEqual([
      'Estornar',
      'Liquidar',
      'Devolver sobra',
      'Devolver prestação',
      'Prestar contas',
      'Enviar recurso',
    ])
  })

  it('pedir complemento ganha o botão, sem o texto que levava ao site', async () => {
    await abrirDetalhe(detalheDaSaidaFalso({ acoes: ['pedir_complemento'] }))

    expect(await screen.findByRole('button', { name: 'Pedir complemento' })).toBeOnTheScreen()
    expect(rotulosDosBotoes()).toEqual(['Pedir complemento'])
    expect(screen.queryByText('Para pedir o complemento, use o site.')).toBeNull()
  })

  it('código desconhecido não ganha botão e, sozinho, não abre a seção', async () => {
    await abrirDetalhe(detalheDaSaidaFalso({ acoes: ['cancelar', 'acao_futura'] }))

    await screen.findByTestId('detalhe-da-saida')
    expect(screen.queryByTestId('acoes-da-saida')).toBeNull()
  })
})

describe('devolver prestação, liquidar e estornar (RF-077, RF-079, RF-083, RN-011)', () => {
  async function abrirAcao(acao: string, rotulo: string, extras: Record<string, Responder> = {}) {
    const falsa = await abrirDetalhe(detalheDaSaidaFalso({ situacao: 'EM_CONFERENCIA', acoes: [acao] }), {
      [MOTIVOS]: () => json(200, [MOTIVO]),
      [DEVOLVER_PRESTACAO]: () => json(200, detalheDaSaidaFalso({ situacao: 'RECURSO_ENVIADO' })),
      [LIQUIDAR]: () => json(200, detalheDaSaidaFalso({ situacao: 'LIQUIDADA' })),
      [ESTORNAR]: () => json(201, {}),
      ...extras,
    })
    await fireEvent.press(await screen.findByRole('button', { name: rotulo }))
    return falsa
  }

  it('devolver a prestação pede o motivo do tipo certo e envia { motivo_id, texto }', async () => {
    const falsa = await abrirAcao('devolver_prestacao', 'Devolver prestação')
    const detalhes = contar(falsa, DETALHE)

    expect(screen.getByRole('button', { name: 'Confirmar' }).props.accessibilityState.disabled).toBe(true)
    await fireEvent.press(await screen.findByRole('radio', { name: MOTIVO.texto }))
    expect(falsa.pedidos.filter((p) => p.rota === MOTIVOS).at(-1)?.parametros.get('tipo_de_decisao')).toBe(
      'financeiro.prestacao_devolver',
    )
    expect(screen.queryByLabelText('Justificativa')).toBeNull()
    await fireEvent.changeText(screen.getByLabelText('Texto (opcional)'), 'Refaça com a nota fiscal.')
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('Pronto: a saída foi atualizada.')).toBeOnTheScreen()
    expect(falsa.pedidos.find((p) => p.rota === DEVOLVER_PRESTACAO)?.corpo).toEqual({
      motivo_id: MOTIVO.id,
      texto: 'Refaça com a nota fiscal.',
    })
    expect(screen.queryByRole('button', { name: 'Confirmar' })).toBeNull()
    await waitFor(() => expect(contar(falsa, DETALHE)).toBeGreaterThan(detalhes))
  })

  it('estornar pede o motivo e a justificativa e envia { motivo_id, justificativa }', async () => {
    const falsa = await abrirAcao('estornar', 'Estornar')

    await fireEvent.press(await screen.findByRole('radio', { name: MOTIVO.texto }))
    expect(falsa.pedidos.filter((p) => p.rota === MOTIVOS).at(-1)?.parametros.get('tipo_de_decisao')).toBe(
      'financeiro.estornar',
    )
    expect(screen.queryByLabelText('Texto (opcional)')).toBeNull()
    expect(screen.getByRole('button', { name: 'Confirmar' }).props.accessibilityState.disabled).toBe(true)
    await fireEvent.changeText(screen.getByLabelText('Justificativa'), 'Pago em duplicidade.')
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('Pronto: a saída foi atualizada.')).toBeOnTheScreen()
    expect(falsa.pedidos.find((p) => p.rota === ESTORNAR)?.corpo).toEqual({
      motivo_id: MOTIVO.id,
      justificativa: 'Pago em duplicidade.',
    })
  })

  it('liquidar envia { justificativa }, mesmo vazia, e a API decide se ela é exigida', async () => {
    const falsa = await abrirAcao('liquidar', 'Liquidar')

    const campo = screen.getByLabelText(
      'Justificativa (obrigatória se o gasto passou do enviado e não haverá reembolso)',
    )
    expect(campo.props.maxLength).toBe(1000)
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('Pronto: a saída foi atualizada.')).toBeOnTheScreen()
    expect(falsa.pedidos.find((p) => p.rota === LIQUIDAR)?.corpo).toEqual({ justificativa: '' })
  })

  it('liquidar sem a justificativa exigida mostra o erro no campo', async () => {
    const mensagem = 'Informe a justificativa: o gasto passou do enviado e não haverá reembolso.'
    await abrirAcao('liquidar', 'Liquidar', {
      [LIQUIDAR]: erroDaApi(400, 'VALIDATION_ERROR', 'Dados inválidos.', { justificativa: [mensagem] }),
    })

    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    const campo = await screen.findByTestId('saida-liquidacao-justificativa')
    expect(campo).toBeOnTheScreen()
    expect(await screen.findByText(mensagem)).toBeOnTheScreen()
    expect(screen.getByText('Confira os campos destacados.')).toBeOnTheScreen()
  })

  it.each([
    ['DIFERENCA_NAO_ACERTADA', 'Informe justificativa ou resolva a diferença antes de liquidar.'],
    ['DEVOLUCAO_PENDENTE', 'Aguarde a validação da devolução pendente antes de liquidar.'],
  ])('liquidar com %s mostra o texto do site e consulta o detalhe de novo', async (codigo, texto) => {
    const falsa = await abrirAcao('liquidar', 'Liquidar', {
      [LIQUIDAR]: erroDaApi(422, codigo, 'Mensagem interna da API.'),
    })
    const detalhes = contar(falsa, DETALHE)

    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText(texto)).toBeOnTheScreen()
    await waitFor(() => expect(contar(falsa, DETALHE)).toBeGreaterThan(detalhes))
  })

  it('um 403 ao estornar mostra o texto e reconsulta as ações gerais', async () => {
    const falsa = await abrirAcao('estornar', 'Estornar', { [ESTORNAR]: erroDaApi(403, 'PERMISSION_DENIED') })
    const acoes = contar(falsa, ACOES_GERAIS)

    await fireEvent.press(await screen.findByRole('radio', { name: MOTIVO.texto }))
    await fireEvent.changeText(screen.getByLabelText('Justificativa'), 'Pago em duplicidade.')
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(contar(falsa, ACOES_GERAIS)).toBeGreaterThan(acoes))
  })

  it('Fechar descarta o formulário aberto', async () => {
    await abrirAcao('devolver_prestacao', 'Devolver prestação')

    await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }))

    expect(screen.queryByLabelText('Texto (opcional)')).toBeNull()
    expect(screen.getByRole('button', { name: 'Devolver prestação' })).toBeOnTheScreen()
  })
})
