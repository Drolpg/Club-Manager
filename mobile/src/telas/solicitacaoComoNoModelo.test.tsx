import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import {
  abrirDetalhe,
  apiDoDetalhe,
  CONTEUDO_DO_GASTO,
  detalhe,
  DETALHE,
  HISTORICO,
  MOTIVOS,
  PESSOA_APROVADORA,
  PESSOA_SOLICITANTE,
  versao,
} from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'

let mockEscala = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 3, fontScale: mockEscala }),
}))
jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const DECIDIR = ['aprovar', 'contestar', 'recusar']
const GASTO = versao({
  conteudo: CONTEUDO_DO_GASTO,
  valor: '1850.00',
  resumo: 'Uniformes do time de base',
  justificativa: 'Jogo de uniformes para março.',
})

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
  mockEscala = 1
})

afterEach(() => {
  jest.restoreAllMocks()
})

type Elemento = { props: { style?: unknown } }

function estilo(elemento: Elemento) {
  return StyleSheet.flatten(elemento.props.style as never) as Record<string, unknown>
}

const gasto = (dados: Record<string, unknown> = {}, extras: Parameters<typeof apiDoDetalhe>[1] = {}) =>
  apiDoDetalhe({ tipo_nome: 'Gasto', versoes: [GASTO], acoes: DECIDIR, ...dados }, extras)

const rolagem = () => within(screen.getByTestId('detalhe-da-solicitacao'))
const nomes = () =>
  within(screen.getByTestId('acoes-da-solicitacao'))
    .getAllByRole('button')
    .map((botao) => botao.props.accessibilityLabel)

describe('solicitação aberta como no modelo aprovado (RF-163, RNF-21)', () => {
  it('volta por um link com o nome de onde veio, que a leitura também diz', async () => {
    await abrirDetalhe(gasto())
    const voltar = await screen.findByRole('button', { name: 'Voltar para Aprovações' })

    expect(within(voltar).getByText('‹ Aprovações')).toBeOnTheScreen()
    expect(estilo(voltar).minHeight).toBeGreaterThanOrEqual(44)
  })

  it('o destaque traz a situação, o título, o valor em 40 e quem pediu', async () => {
    await abrirDetalhe(gasto())
    const cabecalho = within(await screen.findByTestId('cabecalho-da-solicitacao'))

    expect(cabecalho.getByLabelText('Situação: Em análise')).toBeOnTheScreen()
    const titulo = cabecalho.getByRole('header', { name: 'Uniformes do time de base' })
    expect(estilo(titulo)).toMatchObject({ fontSize: 19, fontFamily: 'Outfit_600SemiBold' })
    const valor = cabecalho.getByText('R$ 1.850,00')
    expect(estilo(valor).fontSize).toBe(40)
    expect(valor.props).toMatchObject({ numberOfLines: 1, adjustsFontSizeToFit: true })
    expect(cabecalho.getByText('Gasto · pedido por Bruno Solicitante, 01/12')).toBeOnTheScreen()
  })

  it('num tipo sem valor, o destaque não mostra número nenhum', async () => {
    await abrirDetalhe(gasto({ tem_valor: false, versoes: [{ ...GASTO, valor: null }] }))
    const cabecalho = within(await screen.findByTestId('cabecalho-da-solicitacao'))
    expect(cabecalho.queryByText(/R\$/)).toBeNull()
  })

  it('a justificativa e o anexo ficam no mesmo cartão, com "Abrir" à vista', async () => {
    await abrirDetalhe(gasto())
    const cartao = within(await screen.findByTestId('versao-1'))

    expect(cartao.getByText('Justificativa')).toBeOnTheScreen()
    expect(cartao.getByText('Jogo de uniformes para março.')).toBeOnTheScreen()
    expect(cartao.getByText('cotacao.pdf')).toBeOnTheScreen()
    expect(cartao.getByText('Anexo')).toBeOnTheScreen()
    const abrir = cartao.getByRole('button', { name: 'Abrir cotação (cotacao.pdf)' })
    expect(within(abrir).getByText('Abrir')).toBeOnTheScreen()
  })

  it('cada linha do histórico tem a ação, quem e quando, e a justificativa numa terceira', async () => {
    const registros = [
      {
        acao: 'SOLICITACAO_CONTESTADA',
        ator: PESSOA_APROVADORA,
        justificativa: 'Está caro.',
        criado_em: '2026-12-02T13:00:00Z',
      },
      {
        acao: 'SOLICITACAO_ENVIADA',
        ator: PESSOA_SOLICITANTE,
        justificativa: '',
        criado_em: '2026-12-01T13:00:00Z',
      },
    ]
    await abrirDetalhe(gasto({}, { [HISTORICO]: () => json(200, registros) }))
    const historico = within(await screen.findByTestId('historico'))

    expect(historico.getByRole('header', { name: 'Histórico' })).toBeOnTheScreen()
    expect(historico.getByText('Contestada')).toBeOnTheScreen()
    expect(historico.getByText(/^Dora Aprovadora · 02\/12, \d{2}:\d{2}$/)).toBeOnTheScreen()
    expect(historico.getByText('Está caro.')).toBeOnTheScreen()
    // A leitura traz a data com o ano.
    expect(historico.getByLabelText(/^Enviada, Bruno Solicitante, 01\/12\/2026/)).toBeOnTheScreen()
  })

  it('a barra de decisão fica fixa, com Aprovar em cima e as outras duas lado a lado', async () => {
    await abrirDetalhe(gasto())
    await screen.findByTestId('acoes-da-solicitacao')

    expect(rolagem().queryByTestId('acoes-da-solicitacao')).toBeNull()
    expect(nomes()).toEqual(['Aprovar', 'Contestar', 'Recusar'])
    const linhas = screen.getAllByTestId('linha-de-acoes')
    expect(linhas).toHaveLength(2)
    expect(within(linhas[0]!).getAllByRole('button')).toHaveLength(1)
    expect(within(linhas[1]!).getAllByRole('button')).toHaveLength(2)
    expect(estilo(linhas[1]!).flexDirection).toBe('row')
    expect(estilo(screen.getByTestId('acao-recusar'))).toMatchObject({
      borderWidth: 1,
      backgroundColor: 'transparent',
    })
  })

  it('as decisões vêm primeiro e as demais depois, na ordem da API, sem criar nem esconder', async () => {
    await abrirDetalhe(gasto({ acoes: ['retirar', 'cancelar', 'aprovar', 'contestar', 'recusar'] }))
    await screen.findByTestId('acoes-da-solicitacao')

    expect(nomes()).toEqual(['Aprovar', 'Contestar', 'Recusar', 'Retirar', 'Cancelar'])
  })

  it('com a letra a 200%, a barra vai para o fim do conteúdo, numa coluna', async () => {
    mockEscala = 2
    await abrirDetalhe(gasto())
    await screen.findByTestId('acoes-da-solicitacao')

    expect(rolagem().getByTestId('acoes-da-solicitacao')).toBeOnTheScreen()
    for (const linha of screen.getAllByTestId('linha-de-acoes')) {
      expect(estilo(linha).flexDirection).toBe('column')
    }
  })

  it('com a letra a 130%, a barra continua fixa', async () => {
    mockEscala = 1.3
    await abrirDetalhe(gasto())
    await screen.findByTestId('acoes-da-solicitacao')
    expect(rolagem().queryByTestId('acoes-da-solicitacao')).toBeNull()
  })

  it('o formulário abre num cartão antes da versão, e a barra deixa de cobrir a tela', async () => {
    await abrirDetalhe(gasto({}, { [MOTIVOS]: () => json(200, []) }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Recusar' }))

    expect(rolagem().getByTestId('formulario-da-acao')).toBeOnTheScreen()
    expect(rolagem().getByTestId('acoes-da-solicitacao')).toBeOnTheScreen()
    const ordem = rolagem()
      .getAllByTestId(/^(formulario-da-acao|versao-1|acoes-da-solicitacao)$/)
      .map((item) => item.props.testID)
    expect(ordem).toEqual(['formulario-da-acao', 'versao-1', 'acoes-da-solicitacao'])

    await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }))
    expect(rolagem().queryByTestId('acoes-da-solicitacao')).toBeNull()
  })

  it('as versões anteriores ficam depois do histórico, só quando existem', async () => {
    await abrirDetalhe(
      gasto({ numero_da_versao_atual: 2, versoes: [versao({ resumo: 'Antiga' }), { ...GASTO, numero: 2 }] }),
    )
    expect(await screen.findByRole('header', { name: 'Versões anteriores' })).toBeOnTheScreen()
    expect(within(screen.getByTestId('versao-1')).getByText('Versão 1: Antiga')).toBeOnTheScreen()
    // A versão que se decide diz qual é, de quem e de quando.
    expect(
      within(screen.getByTestId('versao-2')).getByText(/^Versão 2 · Bruno Solicitante · 01\/12\/2026/),
    ).toBeOnTheScreen()
  })

  it('com uma versão só, não há seção de anteriores', async () => {
    await abrirDetalhe(gasto())
    await screen.findByTestId('versao-1')
    expect(screen.queryByText('Versões anteriores')).toBeNull()
  })

  it('anuncia o carregamento e, sem rede, diz que espera a conexão', async () => {
    let liberar: () => void = () => undefined
    const api = gasto()
    api.rotas[DETALHE] = () =>
      new Promise((resolver) => (liberar = () => resolver(json(200, detalhe({ versoes: [GASTO] })))))
    await abrirDetalhe(api)
    expect(await screen.findByLabelText('Carregando')).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'Solicitação' })).toBeOnTheScreen()

    await act(async () => definirRede(false))
    expect(await screen.findByText('A solicitação aparece quando a conexão voltar.')).toBeOnTheScreen()
    await act(async () => {
      definirRede(true)
      liberar()
    })
    expect(await screen.findByTestId('versao-1')).toBeOnTheScreen()
  })

  it('em falha, "Tentar de novo" recupera o detalhe', async () => {
    const api = gasto({}, { [DETALHE]: erroDaApi(500, 'INTERNAL_ERROR') })
    await abrirDetalhe(api)
    const tentar = await screen.findByRole('button', { name: 'Tentar de novo' })
    api.rotas[DETALHE] = () => json(200, detalhe({ versoes: [GASTO] }))
    await fireEvent.press(tentar)

    expect(await screen.findByTestId('versao-1')).toBeOnTheScreen()
  })

  it('com só o histórico falhando, o resto aparece, e ele pode ser pedido de novo', async () => {
    const api = gasto({}, { [HISTORICO]: erroDaApi(500, 'INTERNAL_ERROR') })
    await abrirDetalhe(api)
    const historico = within(await screen.findByTestId('historico'))
    const tentar = await historico.findByRole('button', { name: 'Tentar de novo' })
    expect(screen.getByTestId('versao-1')).toBeOnTheScreen()
    api.rotas[HISTORICO] = () =>
      json(200, [
        { acao: 'SOLICITACAO_ENVIADA', ator: null, justificativa: '', criado_em: '2026-12-01T13:00:00Z' },
      ])
    await fireEvent.press(tentar)

    await waitFor(() =>
      expect(within(screen.getByTestId('historico')).getByText('Enviada')).toBeOnTheScreen(),
    )
  })
})
