// O contrato novo da API: decidir só sobre o que se leu, o gasto que não aconteceu, agir por quem saiu, a
// edição que cancela o envio e o sistema indisponível.
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { type Href, router } from 'expo-router'
import { AccessibilityInfo } from 'react-native'

import { erroDaApi, json, type Responder, USUARIO_A } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import {
  abrirDetalhe,
  apiDoDetalhe,
  CONTEUDO_DO_GASTO,
  versao,
} from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { caixaFalsa, notificacao } from '@/test/caixaFalsa'
import { abrirCatalogo, apiDosCatalogos } from '@/test/catalogosFalsos'
import {
  apiFinanceiroFalsa,
  detalheDaCobranca,
  PESSOA_BRUNO,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { referenciasDoGasto } from '@/test/formularioDoGastoFalso'
import { definirNotificacoes, limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  detalheDaSaidaFalso,
  prestacaoFalsa,
  rotasDeSaidas,
  rotasDoDetalheDaSaida,
  SAIDA_ID,
} from '@/test/saidasELancamentosFalso'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const F = '/api/v1/financeiro'
const ID = detalheDaCobranca().id
const COBRANCA = `GET ${F}/cobrancas/${ID}/`
const SAIDA = `GET ${F}/saidas/${SAIDA_ID}/`
const LIDO = '0190e000-0000-7000-8000-00000000a001'
const NOVO = '0190e000-0000-7000-8000-00000000a002'
const MOTIVO = { id: '0190e000-0000-7000-8000-00000000a003', texto: 'Conferido' }

let anunciar: jest.SpyInstance

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
  anunciar = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockClear()
})

afterEach(() => {
  jest.restoreAllMocks()
})

const pagamento = (id: string) => ({
  id,
  forma: 'COMPROVANTE',
  data_pagamento: '2026-12-05',
  recebedor: null,
  comprovante_disponivel: false,
  comprovante_nome: '',
  situacao: 'EM_VALIDACAO',
  decidido_por: null,
  motivo_texto: '',
  decisao_texto: '',
  registrado_em: '2026-12-05T12:00:00Z',
  decidido_em: null,
})
const questionamento = (id: string) => ({
  id,
  texto: 'Já paguei',
  situacao: 'ABERTO',
  decisao: null,
  decidido_por: null,
  motivo_texto: '',
  decisao_texto: '',
  aberto_em: '2026-12-05T12:00:00Z',
  decidido_em: null,
})
const cobranca = (acao: string, id: string) =>
  detalheDaCobranca({
    acoes: [acao],
    pagamentos: [{ ...pagamento('0190e000-0000-7000-8000-00000000a000'), situacao: 'REJEITADO' }, pagamento(id)],
    questionamentos: [questionamento(id)],
  })
const saida = (acao: string, id: string) =>
  detalheDaSaidaFalso({
    situacao: 'EM_CONFERENCIA',
    acoes: [acao],
    prestacoes: [prestacaoFalsa({ id: NOVO.replace('a002', 'a009'), situacao: 'DEVOLVIDA' }), prestacaoFalsa({ id })],
  })

const tocar = async (nome: string) => fireEvent.press(await screen.findByRole('button', { name: nome }))
const marcar = async (nome: string) => fireEvent.press(await screen.findByRole('radio', { name: nome }))

async function abrirEm(rotas: Record<string, Responder>, destino: string) {
  const api = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      'GET /api/v1/aprovacoes/motivos/': () => json(200, [MOTIVO]),
      [`GET ${F}/cobrancas/${ID}/historico/`]: () => json(200, []),
      ...rotas,
    }),
  )
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(destino as Href))
  return api
}

const DECISOES = [
  {
    nome: 'validar pagamento',
    destino: `/cobranca/${ID}`,
    tela: 'detalhe-da-cobranca',
    detalhe: COBRANCA,
    dados: (id: string) => cobranca('validar_pagamento', id),
    botao: 'acao-cobranca-validar_pagamento',
    rota: `POST ${F}/cobrancas/${ID}/validar-pagamento/`,
    campo: 'pagamento_id',
    codigo: 'PAGAMENTO_DESATUALIZADO',
    mensagem: 'O pagamento que você conferiu foi trocado por outro. Confira o atual antes de decidir.',
  },
  {
    nome: 'rejeitar pagamento',
    destino: `/cobranca/${ID}`,
    tela: 'detalhe-da-cobranca',
    detalhe: COBRANCA,
    dados: (id: string) => cobranca('rejeitar_pagamento', id),
    botao: 'acao-cobranca-rejeitar_pagamento',
    rota: `POST ${F}/cobrancas/${ID}/rejeitar-pagamento/`,
    campo: 'pagamento_id',
    codigo: 'PAGAMENTO_DESATUALIZADO',
    mensagem: 'O pagamento que você conferiu foi trocado por outro. Confira o atual antes de decidir.',
  },
  {
    nome: 'decidir questionamento',
    destino: `/cobranca/${ID}`,
    tela: 'detalhe-da-cobranca',
    detalhe: COBRANCA,
    dados: (id: string) => cobranca('decidir_questionamento', id),
    botao: 'acao-cobranca-decidir_questionamento',
    antes: () => fireEvent.press(screen.getByTestId('decisao-MANTER')),
    rota: `POST ${F}/cobrancas/${ID}/questionamento/decidir/`,
    campo: 'questionamento_id',
    codigo: 'QUESTIONAMENTO_DESATUALIZADO',
    mensagem:
      'O questionamento que você leu já foi decidido, e há outro no lugar. Leia o atual antes de decidir.',
  },
  {
    nome: 'devolver prestação',
    destino: `/saida/${SAIDA_ID}`,
    tela: 'detalhe-da-saida',
    detalhe: SAIDA,
    dados: (id: string) => saida('devolver_prestacao', id),
    botao: 'saida-acao-devolver_prestacao',
    rota: `POST ${F}/saidas/${SAIDA_ID}/devolver-prestacao/`,
    campo: 'prestacao_id',
    codigo: 'PRESTACAO_DESATUALIZADA',
    mensagem: 'A prestação que você conferiu foi trocada por outra. Confira a atual antes de decidir.',
  },
  {
    nome: 'liquidar',
    destino: `/saida/${SAIDA_ID}`,
    tela: 'detalhe-da-saida',
    detalhe: SAIDA,
    dados: (id: string) => saida('liquidar', id),
    botao: 'saida-acao-liquidar',
    semMotivo: true,
    rota: `POST ${F}/saidas/${SAIDA_ID}/liquidar/`,
    campo: 'prestacao_id',
    codigo: 'PRESTACAO_DESATUALIZADA',
    mensagem: 'A prestação que você conferiu foi trocada por outra. Confira a atual antes de decidir.',
  },
]

describe.each(DECISOES)('$nome', (caso) => {
  async function abrir() {
    const api = await abrirEm(
      { ...rotasDoDetalheDaSaida(saida('liquidar', LIDO)), [caso.detalhe]: () => json(200, caso.dados(LIDO)) },
      caso.destino,
    )
    await fireEvent.press(await screen.findByTestId(caso.botao))
    return api
  }
  async function confirmar() {
    if (caso.antes) await caso.antes()
    if (!caso.semMotivo) await marcar(MOTIVO.texto)
    await tocar('Confirmar')
  }
  const enviados = (api: Awaited<ReturnType<typeof abrir>>) =>
    api.pedidos.filter(({ rota }) => rota === caso.rota).map(({ corpo }) => corpo as Record<string, unknown>)

  it('manda o que estava à vista ao abrir o formulário, mesmo com o detalhe atualizado por trás', async () => {
    const api = await abrir()
    api.rotas[caso.rota] = () => json(200, {})
    api.rotas[caso.detalhe] = () => json(200, caso.dados(NOVO))
    const antes = api.pedidos.filter(({ rota }) => rota === caso.detalhe).length
    await act(async () => screen.getByTestId(caso.tela).props.refreshControl.props.onRefresh())
    await waitFor(() =>
      expect(api.pedidos.filter(({ rota }) => rota === caso.detalhe).length).toBeGreaterThan(antes),
    )

    await confirmar()

    await waitFor(() => expect(enviados(api)).toHaveLength(1))
    expect(enviados(api)[0]?.[caso.campo]).toBe(LIDO)
  })

  it('trocado por outro, fecha a decisão, diz por quê, recarrega e só então decide sobre o novo', async () => {
    const api = await abrir()
    api.rotas[caso.rota] = erroDaApi(409, caso.codigo, 'Atualize a página.')
    api.rotas[caso.detalhe] = () => json(200, caso.dados(NOVO))
    await confirmar()

    expect(await screen.findByText(caso.mensagem)).toBeOnTheScreen()
    expect(anunciar.mock.calls.filter(([dito]) => dito === caso.mensagem)).toHaveLength(1)
    expect(screen.queryByRole('button', { name: 'Confirmar' })).toBeNull()
    expect(screen.queryByText('Descartar o que você preencheu?')).toBeNull()
    // O detalhe novo é desenhado no instante seguinte.
    await act(async () => void (await jest.advanceTimersByTimeAsync(10)))

    api.rotas[caso.rota] = () => json(200, {})
    await fireEvent.press(screen.getByTestId(caso.botao))
    expect(screen.queryByText(caso.mensagem)).toBeNull()
    await confirmar()
    await waitFor(() => expect(enviados(api)).toHaveLength(2))
    expect(enviados(api)[1]?.[caso.campo]).toBe(NOVO)
  })
})

describe('prestação de contas', () => {
  const PRESTAR = `POST ${F}/saidas/${SAIDA_ID}/prestacoes/`
  const EM_NOME = 'Você faz isto em nome de Bruno Tesoureiro, que pediu o gasto.'
  const abrir = (solicitante = { id: USUARIO_A.id, nome: USUARIO_A.nome }, acoes = ['prestar_contas']) =>
    abrirEm(
      {
        ...rotasDoDetalheDaSaida(detalheDaSaidaFalso({ situacao: 'RECURSO_ENVIADO', acoes, solicitante })),
        [PRESTAR]: () => json(201, {}),
      },
      `/saida/${SAIDA_ID}`,
    )
  const pronto = () => !screen.getByRole('button', { name: 'Confirmar' }).props.accessibilityState.disabled

  it.each(['0', '0,00', '0.0'])('com %s, pede o motivo em texto antes de enviar', async (zero) => {
    const api = await abrir()
    await tocar('Prestar contas')
    await fireEvent.changeText(screen.getByLabelText('Total gasto (R$)'), zero)
    expect(screen.getByText('Conte por que o gasto não aconteceu.')).toBeOnTheScreen()
    expect(pronto()).toBe(false)

    await fireEvent.changeText(screen.getByLabelText('Descrição ou justificativa'), 'Jogo cancelado')
    await tocar('Confirmar')
    await waitFor(() => expect(api.pedidos.some(({ rota }) => rota === PRESTAR)).toBe(true))
    expect(api.pedidos.find(({ rota }) => rota === PRESTAR)?.corpo).toMatchObject({
      descricao: 'Jogo cancelado',
      valor: expect.stringMatching(/^0/),
    })
  })

  it('com valor, o motivo continua por conta da API', async () => {
    await abrir()
    await tocar('Prestar contas')
    await fireEvent.changeText(screen.getByLabelText('Total gasto (R$)'), '10')
    expect(screen.queryByText('Conte por que o gasto não aconteceu.')).toBeNull()
    expect(pronto()).toBe(true)
  })

  it.each(['Prestar contas', 'Devolver sobra'])('%s por outra pessoa diz em nome de quem', async (acao) => {
    await abrir(PESSOA_BRUNO, ['prestar_contas', 'devolver_sobra'])
    await tocar(acao)
    expect(screen.getByText(EM_NOME)).toBeOnTheScreen()
  })

  it('o próprio solicitante não vê esse aviso', async () => {
    await abrir()
    await tocar('Prestar contas')
    expect(screen.queryByText(/em nome de/)).toBeNull()
  })

  it('quem prestou as contas não liquida, e a tela diz isso', async () => {
    await abrirEm(
      {
        ...rotasDoDetalheDaSaida(saida('liquidar', LIDO)),
        [`POST ${F}/saidas/${SAIDA_ID}/liquidar/`]: erroDaApi(403, 'QUEM_PRESTOU_NAO_LIQUIDA'),
      },
      `/saida/${SAIDA_ID}`,
    )
    await fireEvent.press(await screen.findByTestId('saida-acao-liquidar'))
    await tocar('Confirmar')
    expect(
      await screen.findByText('Quem prestou as contas não pode conferi-las nem liquidar a saída.'),
    ).toBeOnTheScreen()
  })
})

it.each([
  ['editar', 'APROVADA', 'Editar', true],
  ['reenviar', 'CONTESTADA', 'Reenviar', false],
])('%s um gasto %s avisa do envio cancelado: %s', async (acao, situacao, botao, avisa) => {
  const base = apiDoDetalhe(
    { situacao, acoes: [acao], versoes: [versao({ conteudo: CONTEUDO_DO_GASTO })] },
    { 'GET /api/v1/financeiro/referencias-gastos/': () => json(200, referenciasDoGasto()) },
  )
  await abrirDetalhe(apiFinanceiroFalsa(base.rotas))
  await tocar(botao)
  await screen.findByLabelText('Descrição do item 1')

  const texto = 'O pedido volta para aprovação, e o envio do recurso é cancelado até lá.'
  expect(screen.queryAllByText(texto)).toHaveLength(avisa ? 1 : 0)
})

describe('sistema indisponível', () => {
  const TEXTO = 'O sistema está indisponível no momento. Tente de novo em alguns minutos.'
  const SESSAO = '/api/v1/acesso/app/sessao/'

  it('ao entrar, não parece senha errada', async () => {
    guardado.clear()
    const api = apiFinanceiroFalsa(rotasBaseFinanceiro({ [`POST ${SESSAO}`]: erroDaApi(503, 'INDISPONIVEL') }))
    await abrirApp(api)
    await fireEvent.changeText(await screen.findByTestId('entrada-identificador'), 'ana')
    await fireEvent.changeText(screen.getByTestId('entrada-senha'), 'uma senha qualquer')
    await fireEvent.press(screen.getByTestId('entrada-botao-entrar'))

    expect(await screen.findByText(TEXTO)).toBeOnTheScreen()
    expect(screen.queryByText('Usuário ou senha inválidos.')).toBeNull()
  })

  it('na conferência da abertura, não encerra a sessão guardada', async () => {
    const api = apiFinanceiroFalsa(rotasBaseFinanceiro({ [`GET ${SESSAO}`]: erroDaApi(503, 'INDISPONIVEL') }))
    await abrirApp(api)
    await screen.findByRole('button', { name: 'Tentar de novo' })
    expect(guardado.get('cm.token')).toBe('cma_guardado')
  })
})

it('a chave Pix de CNPJ abre o teclado de letras e vai como foi digitada', async () => {
  await abrirCatalogo(apiDosCatalogos(), '/chaves-pix', 'Chaves Pix')
  await fireEvent.press(await screen.findByRole('button', { name: /^Tipo/ }))
  await marcar('CNPJ')
  const chave = screen.getByLabelText('Chave')
  expect(chave.props.keyboardType ?? 'default').toBe('default')
  await fireEvent.changeText(chave, '12ABC34501DE35')
  expect(screen.getByLabelText('Chave')).toHaveDisplayValue('12ABC34501DE35')
})

describe('avisos novos', () => {
  const rotas = () => ({
    [`GET ${F}/acoes/`]: () => json(200, { acoes: ['ver_saidas'] }),
    ...rotasDeSaidas(),
    ...rotasDoDetalheDaSaida(detalheDaSaidaFalso()),
  })
  const COM_SAIDAS = notificacao({
    tipo: 'financeiro.diretor_desativado_com_saidas',
    item_tipo: 'diretor_desativado',
    titulo: 'Diretor desativado com saídas em aberto',
  })
  const SUSPENSO = notificacao({
    tipo: 'financeiro.envio_suspenso',
    item_tipo: 'saida',
    item_id: SAIDA_ID,
    titulo: 'Não envie o recurso',
  })

  it('o do diretor desativado abre a lista de saídas, também com o app fechado', async () => {
    definirNotificacoes({ ultimoToque: COM_SAIDAS.id })
    await abrirApp(apiFinanceiroFalsa(rotasBaseFinanceiro({ ...caixaFalsa([COM_SAIDAS]).rotas, ...rotas() })))

    expect(await screen.findByTestId('saidas-lista')).toBeOnTheScreen()
    // Em Avisos fica a caixa, e não o aviso aberto, que levaria de novo às saídas.
    await fireEvent.press(screen.getByRole('tab', { name: /^Avisos/ }))
    await waitFor(() => expect(screen).toHavePathname('/notificacoes'))
  })

  it('o do envio suspenso abre a saída', async () => {
    await abrirEm({ ...caixaFalsa([SUSPENSO]).rotas, ...rotas() }, '/notificacoes')
    await fireEvent.press(await screen.findByTestId(`caixa-item-${SUSPENSO.id}`))
    expect(await screen.findByTestId('detalhe-da-saida')).toBeOnTheScreen()
  })

  it('o do diretor desativado com cobranças continua sem tela própria', async () => {
    const outro = notificacao({
      tipo: 'financeiro.diretor_desativado_com_cobrancas',
      item_tipo: 'diretor_desativado',
      titulo: 'Diretor desativado',
    })
    await abrirEm({ ...caixaFalsa([outro]).rotas, ...rotas() }, '/notificacoes')
    await fireEvent.press(await screen.findByTestId(`caixa-item-${outro.id}`))
    expect(within(await screen.findByTestId('destaque-da-notificacao')).getByText(outro.titulo)).toBeOnTheScreen()
  })
})
