import { fireEvent, screen, waitFor } from '@testing-library/react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import {
  apiFinanceiroFalsa,
  detalheDaCobranca,
  itemDeCobranca,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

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

const ID = '0190e000-0000-7000-8000-000000000301'
const DETALHE = `GET /api/v1/financeiro/cobrancas/${ID}/`
const HISTORICO = `GET /api/v1/financeiro/cobrancas/${ID}/historico/`
const MOTIVOS = 'GET /api/v1/aprovacoes/motivos/'
const ACOES_GERAIS = 'GET /api/v1/financeiro/acoes/'
const MOTIVO_ID = '0190m000-0000-7000-8000-000000000001'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrirDetalheComAcoes(acoes: string[], extras: Record<string, Responder> = {}) {
  const item = itemDeCobranca({ id: ID })
  const falsa = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      [ACOES_GERAIS]: () => json(200, { acoes: ['ver_cobrancas'] }),
      'GET /api/v1/financeiro/minhas-cobrancas/': () => json(200, { itens: [item], tem_mais: false }),
      'GET /api/v1/financeiro/cobrancas/': () => json(200, { itens: [item], tem_mais: false }),
      [DETALHE]: () => json(200, detalheDaCobranca({ id: ID, acoes })),
      [HISTORICO]: () => json(200, []),
      [MOTIVOS]: (pedido) => {
        const tipo = new URL(pedido.url).searchParams.get('tipo_de_decisao') ?? ''
        return json(200, [{ id: MOTIVO_ID, tipo_de_decisao: tipo, texto: `Motivo de ${tipo}`, ativo: true }])
      },
      ...extras,
    }),
  )
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
  await fireEvent.press(await screen.findByTestId(`cobranca-${ID}`))
  await screen.findByRole('header', { name: 'Mensalidade de dezembro' })
  return falsa
}

describe('decisões da gestão sobre a cobrança', () => {
  it.each([
    [
      'validar_pagamento',
      'Validar pagamento',
      'financeiro.pagamento_validar',
      `POST /api/v1/financeiro/cobrancas/${ID}/validar-pagamento/`,
    ],
    [
      'rejeitar_pagamento',
      'Rejeitar pagamento',
      'financeiro.pagamento_rejeitar',
      `POST /api/v1/financeiro/cobrancas/${ID}/rejeitar-pagamento/`,
    ],
    [
      'cancelar',
      'Cancelar',
      'financeiro.cobranca_cancelar',
      `POST /api/v1/financeiro/cobrancas/${ID}/cancelar/`,
    ],
    [
      'perdoar',
      'Perdoar',
      'financeiro.divida_decidir',
      `POST /api/v1/financeiro/cobrancas/${ID}/perdoar/`,
    ],
    [
      'manter_divida',
      'Manter dívida',
      'financeiro.divida_decidir',
      `POST /api/v1/financeiro/cobrancas/${ID}/manter-divida/`,
    ],
  ])(
    '%s pede motivos do tipo certo, bloqueia Confirmar sem motivo e envia o corpo do site',
    async (acao, rotuloBotao, tipoEsperado, rotaEsperada) => {
      const falsa = await abrirDetalheComAcoes([acao], {
        [rotaEsperada]: () => json(200, detalheDaCobranca({ id: ID, situacao: 'PAGA', acoes: [] })),
      })

      await fireEvent.press(screen.getByRole('button', { name: rotuloBotao }))
      expect(await screen.findByText(`Motivo de ${tipoEsperado}`)).toBeOnTheScreen()
      const pedidoMotivos = falsa.pedidos.find((p) => p.rota === MOTIVOS)
      expect(pedidoMotivos?.parametros.get('tipo_de_decisao')).toBe(tipoEsperado)

      expect(screen.getByRole('button', { name: 'Confirmar' }).props.accessibilityState).toMatchObject({
        disabled: true,
      })

      await fireEvent.press(screen.getByText(`Motivo de ${tipoEsperado}`))
      await fireEvent.changeText(screen.getByLabelText('Texto (opcional)'), 'Observação da gestão')
      const antesDetalhe = falsa.pedidos.filter((p) => p.rota === DETALHE).length
      const antesHistorico = falsa.pedidos.filter((p) => p.rota === HISTORICO).length

      await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))
      expect(await screen.findByText('Pronto: a cobrança foi atualizada.')).toBeOnTheScreen()

      const enviado = falsa.pedidos.find((p) => p.rota === rotaEsperada)
      expect(enviado?.corpo).toEqual({ motivo_id: MOTIVO_ID, texto: 'Observação da gestão' })
      await waitFor(() => {
        expect(falsa.pedidos.filter((p) => p.rota === DETALHE).length).toBeGreaterThan(antesDetalhe)
        expect(falsa.pedidos.filter((p) => p.rota === HISTORICO).length).toBeGreaterThan(antesHistorico)
      })
    },
  )

  it('decidir questionamento envia decisao, motivo_id e texto e suporta as três decisões', async () => {
    const rota = `POST /api/v1/financeiro/cobrancas/${ID}/questionamento/decidir/`
    const falsa = await abrirDetalheComAcoes(['decidir_questionamento'], {
      [rota]: () => json(200, detalheDaCobranca({ id: ID, situacao: 'ISENTA', acoes: [] })),
    })

    await fireEvent.press(screen.getByRole('button', { name: 'Decidir questionamento' }))
    expect(await screen.findByText('Motivo de financeiro.questionamento_decidir')).toBeOnTheScreen()
    expect(screen.getByText('Manter cobrança')).toBeOnTheScreen()
    expect(screen.getByText('Isentar cobrança')).toBeOnTheScreen()
    expect(screen.getByText('Cancelar cobrança')).toBeOnTheScreen()

    expect(screen.getByRole('button', { name: 'Confirmar' }).props.accessibilityState).toMatchObject({
      disabled: true,
    })

    await fireEvent.press(screen.getByText('Isentar cobrança'))
    await fireEvent.press(screen.getByText('Motivo de financeiro.questionamento_decidir'))
    await fireEvent.changeText(screen.getByLabelText('Texto (opcional)'), 'Comprovante aceito')
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('Pronto: a cobrança foi atualizada.')).toBeOnTheScreen()
    const enviado = falsa.pedidos.find((p) => p.rota === rota)
    expect(enviado?.corpo).toEqual({
      decisao: 'ISENTAR',
      motivo_id: MOTIVO_ID,
      texto: 'Comprovante aceito',
    })
  })

  it('isentar exige justificativa e envia { justificativa }', async () => {
    const rota = `POST /api/v1/financeiro/cobrancas/${ID}/isentar/`
    const falsa = await abrirDetalheComAcoes(['isentar'], {
      [rota]: () => json(200, detalheDaCobranca({ id: ID, situacao: 'ISENTA', acoes: [] })),
    })

    await fireEvent.press(screen.getByRole('button', { name: 'Isentar' }))
    expect(screen.getByRole('button', { name: 'Confirmar' }).props.accessibilityState).toMatchObject({
      disabled: true,
    })

    await fireEvent.changeText(screen.getByLabelText('Justificativa'), 'Atleta isento por deliberação')
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('Pronto: a cobrança foi atualizada.')).toBeOnTheScreen()
    expect(falsa.pedidos.find((p) => p.rota === rota)?.corpo).toEqual({
      justificativa: 'Atleta isento por deliberação',
    })
  })

  it('estornar exige motivo e justificativa e envia { motivo_id, justificativa }', async () => {
    const rota = `POST /api/v1/financeiro/cobrancas/${ID}/estornar/`
    const falsa = await abrirDetalheComAcoes(['estornar'], {
      [rota]: () =>
        json(201, {
          registro: detalheDaCobranca({ id: ID, situacao: 'ESTORNADA', acoes: [] }),
          estorno: { id: '0190f900-0000-7000-8000-000000000001' },
        }),
    })

    await fireEvent.press(screen.getByRole('button', { name: 'Estornar' }))
    expect(await screen.findByText('Motivo de financeiro.estornar')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Confirmar' }).props.accessibilityState).toMatchObject({
      disabled: true,
    })

    await fireEvent.press(screen.getByText('Motivo de financeiro.estornar'))
    expect(screen.getByRole('button', { name: 'Confirmar' }).props.accessibilityState).toMatchObject({
      disabled: true,
    })

    await fireEvent.changeText(screen.getByLabelText('Justificativa'), 'Pagamento estornado no extrato')
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('Pronto: a cobrança foi atualizada.')).toBeOnTheScreen()
    expect(falsa.pedidos.find((p) => p.rota === rota)?.corpo).toEqual({
      motivo_id: MOTIVO_ID,
      justificativa: 'Pagamento estornado no extrato',
    })
  })

  it('renegociar adiciona e remove parcelas, converte valor e data e não mostra soma', async () => {
    const rota = `POST /api/v1/financeiro/cobrancas/${ID}/renegociar/`
    const falsa = await abrirDetalheComAcoes(['renegociar'], {
      [rota]: () => json(200, detalheDaCobranca({ id: ID, situacao: 'RENEGOCIADA', acoes: [] })),
    })

    await fireEvent.press(screen.getByRole('button', { name: 'Renegociar' }))
    expect(await screen.findByText('Motivo de financeiro.divida_decidir')).toBeOnTheScreen()
    await fireEvent.press(screen.getByText('Motivo de financeiro.divida_decidir'))

    await fireEvent.changeText(screen.getByLabelText('Valor da parcela 1 (R$)'), '80,50')
    await fireEvent.changeText(screen.getByLabelText('Vencimento da parcela 1'), '15/01/2027')
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar parcela' }))
    await fireEvent.changeText(screen.getByLabelText('Valor da parcela 2 (R$)'), '89,50')
    await fireEvent.changeText(screen.getByLabelText('Vencimento da parcela 2'), '15/02/2027')
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar parcela' }))
    expect(screen.getByLabelText('Valor da parcela 3 (R$)')).toBeOnTheScreen()

    const botoesRemover = screen.getAllByRole('button', { name: 'Remover parcela' })
    expect(botoesRemover).toHaveLength(3)
    await fireEvent.press(screen.getByTestId('parcela-remover-3'))
    expect(screen.queryByLabelText('Valor da parcela 3 (R$)')).toBeNull()
    expect(screen.queryByText(/Total/)).toBeNull()
    expect(screen.queryByText(/170,00/)).toBeNull()

    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))
    expect(await screen.findByText('Pronto: a cobrança foi atualizada.')).toBeOnTheScreen()

    expect(falsa.pedidos.find((p) => p.rota === rota)?.corpo).toEqual({
      motivo_id: MOTIVO_ID,
      texto: '',
      parcelas: [
        { valor: '80.50', vencimento: '2027-01-15' },
        { valor: '89.50', vencimento: '2027-02-15' },
      ],
    })
  })

  it(
    'trata NAO_PODE_CANCELAR recarregando detalhe, erro 400 no campo e 403 invalidando ações gerais',
    async () => {
    const rotaCancelar = `POST /api/v1/financeiro/cobrancas/${ID}/cancelar/`
    const rotaIsentar = `POST /api/v1/financeiro/cobrancas/${ID}/isentar/`
    const falsa = await abrirDetalheComAcoes(['cancelar', 'isentar'], {
      [rotaCancelar]: erroDaApi(422, 'NAO_PODE_CANCELAR', 'Mensagem genérica da API'),
      [rotaIsentar]: erroDaApi(400, 'VALIDATION_ERROR', 'Confira os campos', {
        justificativa: ['Mínimo de 2 caracteres.'],
      }),
    })

    // 422 NAO_PODE_CANCELAR mostra texto específico da cobrança e recarrega o detalhe
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }))
    await fireEvent.press(await screen.findByText('Motivo de financeiro.cobranca_cancelar'))
    const antesDetalhe = falsa.pedidos.filter((p) => p.rota === DETALHE).length
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('Não é possível cancelar esta cobrança agora.')).toBeOnTheScreen()
    await waitFor(() => {
      expect(falsa.pedidos.filter((p) => p.rota === DETALHE).length).toBeGreaterThan(antesDetalhe)
    })

    // 400 VALIDATION_ERROR exibe erro no campo preservando texto digitado
    await fireEvent.press(screen.getByRole('button', { name: 'Isentar' }))
    await fireEvent.press(await screen.findByTestId('descarte-confirmar'))
    await fireEvent.changeText(screen.getByLabelText('Justificativa'), 'X')
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))
    expect(await screen.findByText('Mínimo de 2 caracteres.')).toBeOnTheScreen()
    expect(screen.getByLabelText('Justificativa').props.value).toBe('X')

    // 403 invalida GET financeiro/acoes/
    falsa.rotas[rotaIsentar] = erroDaApi(403, 'PERMISSION_DENIED')
    const antesAcoes = falsa.pedidos.filter((p) => p.rota === ACOES_GERAIS).length
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => {
      expect(falsa.pedidos.filter((p) => p.rota === ACOES_GERAIS).length).toBeGreaterThan(antesAcoes)
    })
  })
})
