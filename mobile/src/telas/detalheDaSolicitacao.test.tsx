import { act, screen, waitFor, within } from '@testing-library/react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import {
  abrirDetalhe,
  ACOES,
  apiDoDetalhe,
  CAIXA,
  CONTEUDO_DO_GASTO,
  DETALHE,
  HISTORICO,
  PESSOA_APROVADORA,
  pedidosDe,
  versao,
} from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const DATA = /\d{2}\/\d{2}\/\d{4}, \d{2}:\d{2}/
const R = 'R$ '

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

function registro(acao: string, ator: unknown, justificativa: string, criado_em: string) {
  return { acao, ator, justificativa, criado_em }
}

const GASTO = versao({
  numero: 2,
  conteudo: CONTEUDO_DO_GASTO,
  // O total é o da API, e não a soma dos itens: o app nunca soma dinheiro.
  valor: '175.00',
  resumo: 'Bolas de treino',
  justificativa: 'Faltou a bomba',
})

describe('detalhe da solicitação', () => {
  it('mostra o cabeçalho, as versões da mais nova para a mais antiga, a decisão e o histórico', async () => {
    const primeira = versao({
      numero: 1,
      resumo: 'Primeira versão',
      conteudo: { descricao: 'Pedido', itens: ['a', { quantidade: 2 }] },
      decisao: {
        tipo: 'CONTESTAR',
        aprovador: PESSOA_APROVADORA,
        motivo_id: '0190a0b0-0000-7000-8000-0000000000e1',
        motivo_texto: 'Acima do orçamento',
        texto: 'Veja outra loja',
        mensagem: 'Reduza o valor',
        teto_sugerido: '120.00',
        aprovacao_propria: true,
        criada_em: '2026-12-02T13:00:00Z',
      },
    })
    const segunda = versao({ numero: 2, resumo: 'Segunda versão', justificativa: 'Ajustei o valor' })
    const api = apiDoDetalhe(
      {
        numero_da_versao_atual: 2,
        aprovador_indicado: PESSOA_APROVADORA,
        situacao: 'CONTESTADA',
        versoes: [primeira, segunda],
      },
      {
        [HISTORICO]: () =>
          json(200, [
            registro('SOLICITACAO_CONTESTADA', PESSOA_APROVADORA, '', '2026-12-02T13:00:00Z'),
            registro('SOLICITACAO_ENVIADA', null, 'Pelo sistema', '2026-12-01T13:00:00Z'),
            { acao: 'ACAO_NOVA', ator: null, justificativa: '', criado_em: '2026-12-01T12:00:00Z' },
          ]),
      },
    )
    await abrirDetalhe(api)
    expect(await screen.findByRole('header', { name: 'Segunda versão' })).toBeOnTheScreen()
    const cabecalho = within(screen.getByTestId('cabecalho-da-solicitacao'))
    expect(cabecalho.getByText('Pedido de teste · pedido por Bruno Solicitante, 01/12')).toBeOnTheScreen()
    expect(cabecalho.getByLabelText('Situação: Contestada')).toBeOnTheScreen()
    expect(cabecalho.getByText(`${R}150,00`)).toBeOnTheScreen()
    expect(cabecalho.getByText('Aprovador indicado: Dora Aprovadora')).toBeOnTheScreen()

    const versoes = screen.getAllByTestId(/^versao-/)
    expect(versoes.map((item) => item.props.testID)).toEqual(['versao-2', 'versao-1'])
    const v2 = within(versoes[0]!)
    expect(v2.getByText(/^Versão 2 · Bruno Solicitante · /)).toHaveTextContent(DATA)
    // O valor da versão que se decide está no destaque, e só lá.
    expect(v2.queryByText(`${R}150,00`)).toBeNull()
    expect(v2.getByText('Ajustei o valor')).toBeOnTheScreen()
    expect(v2.getByText('Sem decisão ainda.')).toBeOnTheScreen()
    const v1 = within(versoes[1]!)
    expect(v1.getByText(/^Contestada por Dora Aprovadora em /)).toHaveTextContent(DATA)
    expect(v1.getByText(/\(aprovação própria\)$/)).toBeOnTheScreen()
    expect(v1.getByText('Motivo: Acima do orçamento')).toBeOnTheScreen()
    expect(v1.getByText('Veja outra loja')).toBeOnTheScreen()
    expect(v1.getByText('Mensagem: Reduza o valor')).toBeOnTheScreen()
    expect(v1.getByText(`Teto sugerido: ${R}120,00`)).toBeOnTheScreen()
    // Conteúdo genérico: cada chave com o valor, com listas e objetos aninhados.
    expect(v1.getByText('descricao')).toBeOnTheScreen()
    expect(v1.getByText('a')).toBeOnTheScreen()
    expect(v1.getByText('quantidade')).toBeOnTheScreen()
    expect(v1.getByText('2')).toBeOnTheScreen()

    const historico = within(screen.getByTestId('historico'))
    expect(historico.getByText('Contestada')).toBeOnTheScreen()
    expect(historico.getByText(/^Dora Aprovadora · 02\/12, /)).toBeOnTheScreen()
    expect(historico.getByText('Enviada')).toBeOnTheScreen()
    expect(historico.getByText('Pelo sistema')).toBeOnTheScreen()
    expect(historico.getAllByText(/^Sistema · 01\/12, /)).toHaveLength(2)
    expect(historico.getByText('ACAO_NOVA')).toBeOnTheScreen()
  })

  it('num tipo sem valor, a versão não mostra valor', async () => {
    await abrirDetalhe(apiDoDetalhe({ tem_valor: false, versoes: [versao({ valor: null })] }))
    const v1 = within(await screen.findByTestId('versao-1'))
    expect(v1.queryByText('Valor')).toBeNull()
  })

  it('o gasto mostra os itens, o total da API sem soma no app e a visão do caixa em análise', async () => {
    const api = apiDoDetalhe({ numero_da_versao_atual: 2, versoes: [GASTO] })
    await abrirDetalhe(api)
    const gasto = within(await screen.findByTestId('versao-2'))
    expect(gasto.getByText('Bolas de treino')).toBeOnTheScreen()
    expect(gasto.getByText('Material esportivo')).toBeOnTheScreen()
    expect(gasto.getByText('Futebol')).toBeOnTheScreen()
    expect(gasto.getByText('Bola oficial')).toBeOnTheScreen()
    expect(gasto.getByText(`${R}100,00`)).toBeOnTheScreen()
    expect(gasto.getByText('Bomba de ar')).toBeOnTheScreen()
    expect(gasto.getByText(`${R}50,00`)).toBeOnTheScreen()
    expect(within(gasto.getByTestId('total-do-gasto')).getByText(`${R}175,00`)).toBeOnTheScreen()
    expect(gasto.queryByText(`${R}150,00`)).toBeNull()
    const caixa = within(await screen.findByTestId('visao-do-caixa'))
    expect(caixa.getByText('Visão do caixa')).toBeOnTheScreen()
    expect(caixa.getByText(`${R}5.000,00`)).toBeOnTheScreen()
    expect(caixa.getByText(`${R}1.200,00`)).toBeOnTheScreen()
    expect(caixa.getByText(`${R}300,00`)).toBeOnTheScreen()
    expect(caixa.getByText('Entradas validadas')).toBeOnTheScreen()
    expect(caixa.getByText('Saídas liquidadas')).toBeOnTheScreen()
    expect(caixa.getByText('Comprometido')).toBeOnTheScreen()
  })

  it.each([
    ['um gasto aprovado', { situacao: 'APROVADA', numero_da_versao_atual: 2, versoes: [GASTO] }],
    ['outro tipo em análise', {}],
  ])('não consulta a visão do caixa para %s', async (_caso, dados) => {
    const api = apiDoDetalhe(dados)
    await abrirDetalhe(api)
    const numero = (dados as { numero_da_versao_atual?: number }).numero_da_versao_atual ?? 1
    await screen.findByTestId(`versao-${numero}`)
    expect(pedidosDe(api, CAIXA)).toHaveLength(0)
    expect(screen.queryByText('Visão do caixa')).toBeNull()
  })

  it.each([
    ['recusada', erroDaApi(403, 'PERMISSION_DENIED')],
    ['sem rede', () => Promise.reject(new TypeError('Network request failed'))],
  ])('com a visão do caixa %s, o detalhe aparece inteiro, sem a seção e sem erro', async (_caso, caixa) => {
    const api = apiDoDetalhe({ numero_da_versao_atual: 2, versoes: [GASTO] }, { [CAIXA]: caixa })
    await abrirDetalhe(api)
    await screen.findByTestId('versao-2')
    await waitFor(() => expect(pedidosDe(api, CAIXA)).toHaveLength(1))
    const consultasDasAcoes = pedidosDe(api, ACOES).length
    expect(screen.queryByText('Visão do caixa')).toBeNull()
    expect(screen.queryByText('Você não tem permissão para fazer isso.')).toBeNull()
    expect(screen.queryByText(/servidor/)).toBeNull()
    expect(screen.getByText('Histórico')).toBeOnTheScreen()
    expect(pedidosDe(api, ACOES)).toHaveLength(consultasDasAcoes)
  })

  it('texto da API com marcação aparece como texto', async () => {
    const marcado = '<b>negrito</b><script>alert(1)</script>'
    await abrirDetalhe(
      apiDoDetalhe({
        versoes: [versao({ resumo: marcado, justificativa: marcado, conteudo: { nota: marcado } })],
      }),
    )
    expect(await screen.findByRole('header', { name: marcado })).toBeOnTheScreen()
    expect(screen.getAllByText(marcado).length).toBeGreaterThanOrEqual(3)
  })

  it.each([
    ['NOT_FOUND', 404, 'Não encontrado. Volte e abra o item pela lista, ou confira o link.'],
    ['PERMISSION_DENIED', 403, 'Você não tem permissão para fazer isso.'],
  ])('com %s, mostra o texto do código sem o resto do detalhe', async (codigo, status, texto) => {
    await abrirDetalhe(apiDoDetalhe({}, { [DETALHE]: erroDaApi(status, codigo) }))
    expect(await screen.findByText(texto)).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'Solicitação' })).toBeOnTheScreen()
    expect(screen.queryByText('Histórico')).toBeNull()
    expect(screen.queryByText('Versões')).toBeNull()
  })

  it('puxar para baixo consulta o detalhe e o histórico de novo', async () => {
    const api = apiDoDetalhe()
    await abrirDetalhe(api)
    await screen.findByTestId('versao-1')
    const antes = [pedidosDe(api, DETALHE).length, pedidosDe(api, HISTORICO).length]
    const rolagem = screen.getByTestId('detalhe-da-solicitacao')
    await act(async () => rolagem.props.refreshControl.props.onRefresh())
    await waitFor(() => expect(pedidosDe(api, DETALHE).length).toBe(antes[0]! + 1))
    expect(pedidosDe(api, HISTORICO).length).toBe(antes[1]! + 1)
  })
})
