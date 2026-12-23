import { fireEvent, screen, waitFor, within } from '@testing-library/react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import {
  abrirDetalhe,
  ACOES,
  apiDoDetalhe,
  comando,
  DETALHE,
  FILA,
  HISTORICO,
  MOTIVOS,
  pedidosDe,
  consultasDe,
} from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const MOTIVO = {
  id: '0190a0b0-0000-7000-8000-0000000000e1',
  tipo_de_decisao: 'solicitacao.aprovar',
  texto: 'Dentro do orçamento',
}

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

function api(acoes: string[], extras: Record<string, Responder> = {}, dados: Record<string, unknown> = {}) {
  return apiDoDetalhe(
    { acoes, ...dados },
    {
      [MOTIVOS]: () => json(200, [MOTIVO]),
      ...extras,
    },
  )
}

async function abrirAcao(falsa: ReturnType<typeof api>, rotulo: string) {
  await abrirDetalhe(falsa)
  await fireEvent.press(await screen.findByRole('button', { name: rotulo }))
}

function corpoDe(falsa: ReturnType<typeof api>, rota: string) {
  return pedidosDe(falsa, rota).at(-1)?.corpo
}

const aceito = () => json(200, {})

describe('comandos da solicitação', () => {
  it('mostra as ações da API, na ordem, sem reenviar e editar, com o texto que leva ao site', async () => {
    await abrirDetalhe(api(['aprovar', 'contestar', 'recusar', 'reenviar', 'retirar', 'editar', 'novo']))
    const cartao = within(await screen.findByTestId('acoes-da-solicitacao'))
    expect(cartao.getAllByRole('button').map((botao) => botao.props.accessibilityLabel)).toEqual([
      'Aprovar',
      'Contestar',
      'Recusar',
      'Retirar',
    ])
    expect(cartao.getByText('Para reenviar ou editar esta solicitação, use o site.')).toBeOnTheScreen()
  })

  it('sem ações, não há cartão de ações', async () => {
    await abrirDetalhe(api([]))
    await screen.findByTestId('versao-1')
    expect(screen.queryByText('Ações')).toBeNull()
    expect(screen.queryByText('Para reenviar ou editar esta solicitação, use o site.')).toBeNull()
  })

  it.each([
    ['Aprovar', 'aprovar', 'solicitacao.aprovar'],
    ['Recusar', 'recusar', 'solicitacao.recusar'],
  ])('%s pede os motivos do tipo certo e envia o motivo e o texto', async (rotulo, acao, tipo) => {
    const falsa = api([acao], { [comando(acao)]: aceito })
    await abrirAcao(falsa, rotulo)
    const tiposPedidos = () =>
      consultasDe(falsa, '/api/v1/aprovacoes/motivos/').map((busca) => busca.get('tipo_de_decisao'))
    await waitFor(() => expect(tiposPedidos()).toEqual([tipo]))
    const formulario = within(screen.getByTestId('formulario-da-acao'))
    expect(formulario.getByRole('header', { name: rotulo })).toBeOnTheScreen()
    expect(formulario.getByRole('button', { name: 'Confirmar' })).toBeDisabled()
    await fireEvent.press(await formulario.findByRole('radio', { name: 'Dentro do orçamento' }))
    await fireEvent.changeText(formulario.getByLabelText('Texto (opcional)'), 'Pode comprar')
    await fireEvent.press(formulario.getByRole('button', { name: 'Confirmar' }))
    await waitFor(() =>
      expect(corpoDe(falsa, comando(acao))).toEqual({
        versao: 1,
        motivo_id: MOTIVO.id,
        texto: 'Pode comprar',
      }),
    )
  })

  it('contestar leva a mensagem e o teto na forma da API; vazio, o teto vai nulo', async () => {
    const falsa = api(['contestar'], { [comando('contestar')]: aceito })
    await abrirAcao(falsa, 'Contestar')
    const formulario = within(screen.getByTestId('formulario-da-acao'))
    await fireEvent.press(await formulario.findByRole('radio', { name: 'Dentro do orçamento' }))
    expect(formulario.getByRole('button', { name: 'Confirmar' })).toBeDisabled()
    await fireEvent.changeText(formulario.getByLabelText('Mensagem ao solicitante'), 'Reduza o valor')
    await fireEvent.changeText(formulario.getByLabelText('Teto sugerido (opcional)'), '1.500,00')
    await fireEvent.press(formulario.getByRole('button', { name: 'Confirmar' }))
    await waitFor(() =>
      expect(corpoDe(falsa, comando('contestar'))).toEqual({
        versao: 1,
        motivo_id: MOTIVO.id,
        texto: '',
        mensagem: 'Reduza o valor',
        teto_sugerido: '1500.00',
      }),
    )
  })

  it.each([
    ['1500,00', '1500.00'],
    ['1500', '1500'],
    ['0,5', '0.5'],
    ['', null],
  ])('o teto digitado "%s" chega como %p', async (digitado, esperado) => {
    const falsa = api(['contestar'], { [comando('contestar')]: aceito })
    await abrirAcao(falsa, 'Contestar')
    const formulario = within(screen.getByTestId('formulario-da-acao'))
    await fireEvent.press(await formulario.findByRole('radio', { name: 'Dentro do orçamento' }))
    await fireEvent.changeText(formulario.getByLabelText('Mensagem ao solicitante'), 'Ajuste')
    await fireEvent.changeText(formulario.getByLabelText('Teto sugerido (opcional)'), digitado)
    await fireEvent.press(formulario.getByRole('button', { name: 'Confirmar' }))
    await waitFor(() =>
      expect(corpoDe(falsa, comando('contestar'))).toMatchObject({ teto_sugerido: esperado }),
    )
  })

  it('num tipo sem valor, a contestação não tem o campo do teto', async () => {
    await abrirAcao(api(['contestar'], {}, { tem_valor: false }), 'Contestar')
    const formulario = within(screen.getByTestId('formulario-da-acao'))
    expect(formulario.getByLabelText('Mensagem ao solicitante')).toBeOnTheScreen()
    expect(formulario.queryByLabelText('Teto sugerido (opcional)')).toBeNull()
  })

  it('retirar mostra o aviso e não leva corpo', async () => {
    const falsa = api(['retirar'], { [comando('retirar')]: aceito })
    await abrirAcao(falsa, 'Retirar')
    const formulario = within(screen.getByTestId('formulario-da-acao'))
    expect(
      formulario.getByText('A solicitação sai da fila e volta à análise quando você a reenviar.'),
    ).toBeOnTheScreen()
    await fireEvent.press(formulario.getByRole('button', { name: 'Confirmar' }))
    await waitFor(() => expect(pedidosDe(falsa, comando('retirar'))).toHaveLength(1))
    expect(corpoDe(falsa, comando('retirar'))).toBeNull()
  })

  it.each([
    ['Reabrir', 'reabrir', 'Justificativa', { justificativa: 'Novo orçamento' }],
    ['Cancelar', 'cancelar', 'Motivo do cancelamento', { motivo: 'Novo orçamento' }],
  ])('%s pede o campo do catálogo e envia o corpo do site', async (rotulo, acao, campo, corpo) => {
    const falsa = api([acao], { [comando(acao)]: aceito })
    await abrirAcao(falsa, rotulo)
    const formulario = within(screen.getByTestId('formulario-da-acao'))
    expect(formulario.getByRole('button', { name: 'Confirmar' })).toBeDisabled()
    await fireEvent.changeText(formulario.getByLabelText(campo), 'Novo orçamento')
    await fireEvent.press(formulario.getByRole('button', { name: 'Confirmar' }))
    await waitFor(() => expect(corpoDe(falsa, comando(acao))).toEqual(corpo))
  })

  it('aceito: fecha o formulário, avisa e consulta de novo o detalhe, o histórico e a fila', async () => {
    const falsa = api(['aprovar'], { [comando('aprovar')]: aceito })
    await abrirAcao(falsa, 'Aprovar')
    const antes = [DETALHE, HISTORICO, FILA].map((rota) => pedidosDe(falsa, rota).length)
    const formulario = within(screen.getByTestId('formulario-da-acao'))
    await fireEvent.press(await formulario.findByRole('radio', { name: 'Dentro do orçamento' }))
    await fireEvent.press(formulario.getByRole('button', { name: 'Confirmar' }))
    expect(await screen.findByText('Pronto: a solicitação foi atualizada.')).toBeOnTheScreen()
    expect(screen.queryByTestId('formulario-da-acao')).toBeNull()
    await waitFor(() =>
      expect([DETALHE, HISTORICO, FILA].map((rota) => pedidosDe(falsa, rota).length)).toEqual(
        antes.map((quantidade) => quantidade + 1),
      ),
    )
  })

  it('erro de campo aparece no campo e mantém o resto preenchido', async () => {
    const falsa = api(['cancelar'], {
      [comando('cancelar')]: erroDaApi(400, 'VALIDATION_ERROR', 'x', { motivo: ['Motivo longo demais.'] }),
    })
    await abrirAcao(falsa, 'Cancelar')
    const formulario = within(screen.getByTestId('formulario-da-acao'))
    await fireEvent.changeText(formulario.getByLabelText('Motivo do cancelamento'), 'Texto do motivo')
    await fireEvent.press(formulario.getByRole('button', { name: 'Confirmar' }))
    expect(await formulario.findByText('Motivo longo demais.')).toBeOnTheScreen()
    expect(formulario.getByText('Confira os campos destacados.')).toBeOnTheScreen()
    expect(formulario.getByLabelText('Motivo do cancelamento').props.value).toBe('Texto do motivo')
  })

  it('erro de situação mostra a mensagem da API e consulta o detalhe de novo', async () => {
    const falsa = api(['aprovar'], {
      [comando('aprovar')]: erroDaApi(422, 'NAO_ESTA_EM_ANALISE', 'A solicitação não está em análise.'),
    })
    await abrirAcao(falsa, 'Aprovar')
    const antes = pedidosDe(falsa, DETALHE).length
    const formulario = within(screen.getByTestId('formulario-da-acao'))
    await fireEvent.press(await formulario.findByRole('radio', { name: 'Dentro do orçamento' }))
    await fireEvent.press(formulario.getByRole('button', { name: 'Confirmar' }))
    expect(await screen.findByText('A solicitação não está em análise.')).toBeOnTheScreen()
    await waitFor(() => expect(pedidosDe(falsa, DETALHE).length).toBeGreaterThan(antes))
  })

  it('recusa por permissão mostra o texto do catálogo e consulta as ações gerais de novo', async () => {
    const falsa = api(['aprovar'], { [comando('aprovar')]: erroDaApi(403, 'PERMISSION_DENIED') })
    await abrirAcao(falsa, 'Aprovar')
    const antes = pedidosDe(falsa, ACOES).length
    const formulario = within(screen.getByTestId('formulario-da-acao'))
    await fireEvent.press(await formulario.findByRole('radio', { name: 'Dentro do orçamento' }))
    await fireEvent.press(formulario.getByRole('button', { name: 'Confirmar' }))
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(pedidosDe(falsa, ACOES).length).toBeGreaterThan(antes))
  })

  it('"Fechar" fecha o formulário sem pedido', async () => {
    const falsa = api(['aprovar'], { [comando('aprovar')]: aceito })
    await abrirAcao(falsa, 'Aprovar')
    const formulario = within(screen.getByTestId('formulario-da-acao'))
    await fireEvent.press(formulario.getByRole('button', { name: 'Fechar' }))
    expect(screen.queryByTestId('formulario-da-acao')).toBeNull()
    expect(pedidosDe(falsa, comando('aprovar'))).toHaveLength(0)
  })
})
