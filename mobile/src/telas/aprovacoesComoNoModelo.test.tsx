import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { json } from '@/test/apiFalsa'
import { abrirAprovacoes, apiDasAprovacoes, FILA, itemDaLista, LISTA } from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { MARCA_DO_CLUBE } from '@/test/marcaFalsa'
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

const CLARO: Record<string, string> = MARCA_DO_CLUBE.temas.claro
const ESCONDIDOS = { includeHiddenElements: true }
const TEMPO = /^(hoje|há \d+ dias?)$/

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
  mockEscala = 1
})

afterEach(() => {
  jest.restoreAllMocks()
})

type Elemento = { props: { style?: unknown }; parent?: unknown }

function estilo(elemento: Elemento) {
  return StyleSheet.flatten(elemento.props.style as never) as Record<string, unknown>
}

const TRES = [
  itemDaLista({ resumo: 'Uniformes do time de base', valor: '1850.00', tipo_nome: 'Gasto' }),
  itemDaLista({ resumo: 'Torneio de verão', valor: null, tipo_nome: 'Evento' }),
  itemDaLista({ resumo: 'Manutenção da quadra', valor: '640.00', tipo_nome: 'Gasto' }),
]
const comFila = (itens: unknown[] = TRES) => apiDasAprovacoes({ [FILA]: () => json(200, itens) })
const cartao = async (indice: number) => within(await screen.findByTestId(`solicitacao-${TRES[indice]!.id}`))

describe('Aprovações como no modelo aprovado (RF-163, RNF-21)', () => {
  it('as opções são pílulas: a escolhida cheia, com a contagem da fila escrita nela', async () => {
    await abrirAprovacoes(comFila())
    expect(await screen.findByText('Pendências · 3')).toBeOnTheScreen()

    const pendencias = screen.getByRole('tab', { name: 'Pendências' })
    expect(pendencias.props.accessibilityValue).toEqual({ text: '3 em análise' })
    expect(estilo(pendencias).minHeight).toBeGreaterThanOrEqual(48)
    const pilula = screen.getByTestId('aprovacoes-opcao-pendencias-pilula')
    await waitFor(() => expect(estilo(pilula).backgroundColor).toBe(CLARO['--texto']))
    expect(estilo(pilula)).toMatchObject({
      borderRadius: 12,
      paddingVertical: 11,
      paddingHorizontal: 16,
      backgroundColor: CLARO['--texto'],
    })
    expect(estilo(screen.getByText('Pendências · 3')).color).toBe(CLARO['--cartao-fundo'])
    expect(estilo(screen.getByTestId('aprovacoes-opcao-todas-pilula')).backgroundColor).toBe('transparent')
    expect(screen.getByTestId('aprovacoes-opcoes').props.horizontal).toBe(true)
  })

  it('a contagem continua na opção quando "Todas" está aberta', async () => {
    await abrirAprovacoes(comFila())
    await screen.findByText('Pendências · 3')
    await fireEvent.press(screen.getByRole('tab', { name: 'Todas' }))

    expect(await screen.findByText('Nenhuma solicitação encontrada.')).toBeOnTheScreen()
    expect(screen.getByText('Pendências · 3')).toBeOnTheScreen()
  })

  it('o primeiro cartão tem os selos do tipo e do tempo, o valor em 40 e o botão cheio', async () => {
    await abrirAprovacoes(comFila())
    const primeiro = await cartao(0)

    expect(estilo(primeiro.getByText('Uniformes do time de base'))).toMatchObject({
      fontFamily: 'Outfit_600SemiBold',
      fontSize: 18,
    })
    const valor = primeiro.getByText('R$ 1.850,00')
    expect(estilo(valor)).toMatchObject({ fontFamily: 'Outfit_500Medium', fontSize: 40 })
    expect(valor.props).toMatchObject({ numberOfLines: 1, adjustsFontSizeToFit: true })
    expect(estilo(primeiro.getByText('Gasto')).color).toBe(CLARO['--marca-texto-destaque'])
    // Sem o sinal da API de que passou do prazo, o tempo não ganha cor.
    expect(estilo(primeiro.getByText(TEMPO)).color).toBe(CLARO['--texto-suave'])
    const analisar = screen.getAllByTestId('analisar', ESCONDIDOS)
    expect(analisar).toHaveLength(2)
    expect(estilo(analisar[0]!).backgroundColor).toBe(CLARO['--marca-primaria'])
    expect(estilo(analisar[1]!).backgroundColor).toBe(CLARO['--cartao-sutil'])
  })

  it('com os dados da API, o setor vem depois do nome, e só a espera parada ganha a cor de aviso', async () => {
    const parada = itemDaLista({ resumo: 'Uniformes', setor_nome: 'Esportes', parada: true })
    const recente = itemDaLista({ resumo: 'Torneio', setor_nome: null, parada: false })
    await abrirAprovacoes(comFila([parada, recente]))
    const primeiro = within(await screen.findByTestId(`solicitacao-${parada.id}`))
    const segundo = within(screen.getByTestId(`solicitacao-${recente.id}`))

    expect(primeiro.getByText('Bruno Solicitante · Esportes')).toBeOnTheScreen()
    expect(segundo.getByText('Bruno Solicitante')).toBeOnTheScreen()
    await waitFor(() => expect(estilo(primeiro.getByText(TEMPO)).color).toBe(CLARO['--aviso']))
    expect(estilo(segundo.getByText(TEMPO)).color).toBe(CLARO['--texto-suave'])
  })

  it('o leitor de tela diz o setor em qualquer cartão, na fila e em "Todas"', async () => {
    const itens = [1, 2, 3].map(() => itemDaLista({ resumo: 'Bolas', setor_nome: 'Esportes', parada: false }))
    const semSetor = itemDaLista({ resumo: 'Festa', setor_nome: null, parada: false })
    const api = comFila(itens)
    api.rotas[LISTA] = () => json(200, { itens: [itens[0], semSetor], tem_mais: false })
    await abrirAprovacoes(api)
    const leitura = (id: string) => screen.getByTestId(`solicitacao-${id}`).props.accessibilityLabel
    await screen.findByTestId(`solicitacao-${itens[2]!.id}`)

    for (const { id } of itens) expect(leitura(id)).toContain('Bruno Solicitante, Setor: Esportes, R$')
    await fireEvent.press(screen.getByRole('tab', { name: 'Todas' }))
    await screen.findByTestId(`solicitacao-${semSetor.id}`)
    expect(leitura(itens[0]!.id)).toContain('Setor: Esportes')
    expect(leitura(semSetor.id)).not.toContain('Setor')
  })

  it('do terceiro em diante, o cartão é compacto: sem selo nem botão, com o tipo só na leitura', async () => {
    await abrirAprovacoes(comFila())
    const terceiro = await cartao(2)

    expect(estilo(terceiro.getByText('Manutenção da quadra')).fontSize).toBe(16)
    expect(estilo(terceiro.getByText('R$ 640,00')).fontSize).toBe(16)
    expect(terceiro.getByText(/^· (hoje|há \d+ dias?)$/)).toBeOnTheScreen()
    expect(terceiro.queryByText('Gasto')).toBeNull()
    expect(terceiro.queryByTestId('analisar', ESCONDIDOS)).toBeNull()
    expect(screen.getByTestId(`solicitacao-${TRES[2]!.id}`).props.accessibilityLabel).toMatch(
      /^Manutenção da quadra, Gasto, Bruno Solicitante, R\$\s640,00, Aguardando desde \d{2}\/\d{2}\/\d{4}/,
    )
  })

  it('cada cartão é um botão só, e "Analisar" fica fora da leitura', async () => {
    await abrirAprovacoes(comFila())
    await cartao(0)

    expect(within(screen.getByTestId('aprovacoes-fila')).getAllByRole('button')).toHaveLength(3)
    expect(screen.queryByText('Analisar')).toBeNull()
    expect(screen.getAllByText('Analisar', ESCONDIDOS)).toHaveLength(2)
  })

  it('com a letra a 200%, o valor do cartão compacto desce para baixo do título', async () => {
    mockEscala = 2
    await abrirAprovacoes(comFila())
    await cartao(2)

    expect(estilo(screen.getByTestId(`linha-${TRES[2]!.id}`)).flexDirection).toBe('column')
  })

  it('enquanto a fila não chega, anuncia o carregamento', async () => {
    let liberar: () => void = () => undefined
    const api = comFila()
    api.rotas[FILA] = () => new Promise((resolver) => (liberar = () => resolver(json(200, TRES))))
    await abrirAprovacoes(api)

    expect(await screen.findByLabelText('Carregando')).toBeOnTheScreen()
    expect(screen.getByText('Pendências')).toBeOnTheScreen()
    await act(async () => liberar())
    expect(await screen.findByText('Pendências · 3')).toBeOnTheScreen()
  })

  it('sem rede e sem fila, diz que ela aparece quando a conexão voltar', async () => {
    let liberar: () => void = () => undefined
    const api = comFila()
    api.rotas[FILA] = () => new Promise((resolver) => (liberar = () => resolver(json(200, TRES))))
    await abrirAprovacoes(api)
    await screen.findByLabelText('Carregando')
    await act(async () => definirRede(false))

    expect(await screen.findByText('A lista aparece quando a conexão voltar.')).toBeOnTheScreen()
    await act(async () => {
      definirRede(true)
      liberar()
    })
    await waitFor(() => expect(screen.getByText('Pendências · 3')).toBeOnTheScreen())
  })

  it('em "Todas", o cartão compacto tem o selo da situação, e os filtros abrem num cartão', async () => {
    const item = itemDaLista({ resumo: 'Bolas', situacao: 'CONTESTADA', tipo_nome: 'Gasto' })
    await abrirAprovacoes(
      apiDasAprovacoes({ [LISTA]: () => json(200, { itens: [item], tem_mais: false }) }),
    )
    await fireEvent.press(await screen.findByRole('tab', { name: 'Todas' }))
    const linha = within(await screen.findByTestId(`solicitacao-${item.id}`))

    expect(linha.getByText('Contestada')).toBeOnTheScreen()
    expect(linha.getByText(' · Gasto')).toBeOnTheScreen()
    expect(linha.queryByTestId('analisar', ESCONDIDOS)).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Filtros' }))
    expect(estilo(screen.getByTestId('aprovacoes-painel-de-filtros'))).toMatchObject({ borderRadius: 22 })
  })
})
