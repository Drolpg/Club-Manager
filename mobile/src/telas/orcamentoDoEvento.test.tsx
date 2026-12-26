import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  arquivosEnvioEstado,
  documentPickerEstado,
  imagePickerEstado,
  limparComprovantesFalsos,
} from '@/test/comprovantesFalsos'
import {
  apiDeEventos,
  detalheDoEvento,
  ID_DO_EVENTO,
  ID_DO_ORCAMENTO,
  ORCAMENTO,
  rotasDoDetalheDoEvento,
} from '@/test/eventosFalsos'
import {
  CATEGORIA_MATERIAL,
  COTACAO_ACEITA,
  COTACOES,
  cotacaoAceita,
  REFERENCIAS,
  referenciasDoGasto,
  SETOR_BASE,
} from '@/test/formularioDoGastoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { CATEGORIA_TRANSPORTE } from '@/test/saidasELancamentosFalso'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@/eventos/relogio', () => ({ hojeDoAparelho: () => new Date(2026, 11, 12, 10, 0) }))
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

const FOTO = { uri: 'file:///tmp/orcamento.jpg', width: 1200, height: 900, fileName: 'orcamento.jpg' }
const CATEGORIA_EVENTOS = { id: '0b9e4f2a-0000-4000-8000-0000000000c9', nome: 'Eventos' }
const PESSOA_GASTOS = { id: '0b9e4f2a-0000-4000-8000-0000000000f9', nome: 'Gil Gastos' }

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
  imagePickerEstado.resultadoCamera = { canceled: false, assets: [FOTO] }
})

afterEach(() => {
  jest.restoreAllMocks()
})

const COM_CUSTO = detalheDoEvento({ envolve_custo: true, acoes: ['vincular_orcamento', 'cancelar'] })
const COM_ORCAMENTO = detalheDoEvento({
  envolve_custo: true,
  acoes: [],
  orcamento: { solicitacao_id: ID_DO_ORCAMENTO, situacao: 'EM_ANALISE' },
})

function enviosNoCache(): string[] {
  return [...arquivosEnvioEstado.gravados.keys()].filter((k) => k.startsWith('file:///cache/envios/'))
}

const contar = (falsa: ReturnType<typeof apiDeEventos>, rota: string) =>
  falsa.pedidos.filter((p) => p.rota === rota).length
const corpos = (falsa: ReturnType<typeof apiDeEventos>) =>
  falsa.pedidos.filter((p) => p.rota === ORCAMENTO).map((p) => p.corpo)

async function abrirOrcamento(extras: Record<string, Responder> = {}, referencias = {}) {
  let detalhe = COM_CUSTO
  const falsa = apiDeEventos(['ver_eventos'], {
    ...rotasDoDetalheDoEvento(COM_CUSTO),
    [`GET /api/v1/eventos/${ID_DO_EVENTO}/`]: () => json(200, detalhe),
    [REFERENCIAS]: () =>
      json(
        200,
        referenciasDoGasto({ categorias_saida: [CATEGORIA_TRANSPORTE, CATEGORIA_EVENTOS], ...referencias }),
      ),
    [COTACOES]: () => json(201, cotacaoAceita()),
    [ORCAMENTO]: () => {
      detalhe = COM_ORCAMENTO
      return json(201, COM_ORCAMENTO)
    },
    [`GET /api/v1/aprovacoes/solicitacoes/${ID_DO_ORCAMENTO}/`]: erroDaApi(404, 'NOT_FOUND'),
    'GET /api/v1/financeiro/saidas/': () => json(200, { itens: [], tem_mais: false }),
    ...extras,
  })
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(`/evento/${ID_DO_EVENTO}`))
  await fireEvent.press(await screen.findByTestId('evento-acao-vincular_orcamento'))
  await screen.findByRole('radio', { name: SETOR_BASE.nome })
  return falsa
}

async function preencherItem() {
  await fireEvent.press(screen.getByRole('radio', { name: SETOR_BASE.nome }))
  await fireEvent.changeText(screen.getByLabelText('Descrição do item 1'), 'Arbitragem')
  await fireEvent.changeText(screen.getByLabelText('Valor do item 1 (R$)'), '400')
}

describe('orçamento do evento (RF-086, RF-170, RF-035)', () => {
  it('sugere a descrição e a categoria "Eventos", envia a cotação antes e abre o orçamento', async () => {
    const falsa = await abrirOrcamento()

    const descricao = screen.getByLabelText('Descrição do orçamento')
    expect(descricao.props.value).toBe('Orçamento: Amistoso contra o Vila')
    expect(screen.getByRole('radio', { name: 'Eventos' }).props.accessibilityState).toEqual({ checked: true })
    expect(screen.queryByText('Aprovador indicado')).toBeNull()
    await preencherItem()
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    expect(await screen.findByText('Cotação escolhida: orcamento.jpg')).toBeOnTheScreen()

    await fireEvent.press(screen.getByTestId('evento-confirmar-vincular_orcamento'))

    expect(await screen.findByText('Orçamento aberto.')).toBeOnTheScreen()
    expect(await screen.findByTestId('evento-orcamento')).toBeOnTheScreen()
    expect(corpos(falsa)).toEqual([
      {
        descricao: 'Orçamento: Amistoso contra o Vila',
        categoria_id: CATEGORIA_EVENTOS.id,
        setor_id: SETOR_BASE.id,
        itens: [{ descricao: 'Arbitragem', valor: '400' }],
        cotacao_id: COTACAO_ACEITA,
      },
    ])
    const ordem = falsa.pedidos.map((p) => p.rota).filter((r) => r === COTACOES || r === ORCAMENTO)
    expect(ordem).toEqual([COTACOES, ORCAMENTO])
    expect(enviosNoCache()).toEqual([])
  })

  it('sem a categoria "Eventos", sugere a primeira; sem cotação, manda cotacao_id nulo', async () => {
    const falsa = await abrirOrcamento({}, { categorias_saida: [CATEGORIA_MATERIAL, CATEGORIA_TRANSPORTE] })

    expect(screen.getByRole('radio', { name: CATEGORIA_MATERIAL.nome }).props.accessibilityState).toEqual({
      checked: true,
    })
    await preencherItem()
    await fireEvent.press(screen.getByTestId('evento-confirmar-vincular_orcamento'))

    await screen.findByText('Orçamento aberto.')
    expect(corpos(falsa)[0]).toMatchObject({ categoria_id: CATEGORIA_MATERIAL.id, cotacao_id: null })
    expect(contar(falsa, COTACOES)).toBe(0)
  })

  it('com a exigência das referências do gasto, envia o aprovador indicado escolhido', async () => {
    const falsa = await abrirOrcamento(
      {},
      { precisa_indicar_aprovador: true, aprovadores_elegiveis: [PESSOA_GASTOS] },
    )
    await preencherItem()
    await fireEvent.press(screen.getByRole('radio', { name: PESSOA_GASTOS.nome }))
    await fireEvent.press(screen.getByTestId('evento-confirmar-vincular_orcamento'))

    await screen.findByText('Orçamento aberto.')
    expect(corpos(falsa)[0]).toMatchObject({ aprovador_indicado_id: PESSOA_GASTOS.id })
  })

  it('o erro de um item aparece abaixo dele, e o 422 mostra o texto e reaproveita a cotação', async () => {
    let tentativas = 0
    const falsa = await abrirOrcamento({
      [ORCAMENTO]: () => {
        tentativas += 1
        if (tentativas === 1) {
          return erroDaApi(400, 'VALIDATION_ERROR', 'x', {
            itens: { '0': { valor: [{ message: 'Um número válido é necessário.', code: 'invalid' }] } },
          })()
        }
        return erroDaApi(422, 'EVENTO_SEM_CUSTO', 'Este evento não envolve custo: não tem orçamento.')()
      },
    })
    await preencherItem()
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    await screen.findByText('Cotação escolhida: orcamento.jpg')

    await fireEvent.press(screen.getByTestId('evento-confirmar-vincular_orcamento'))
    expect(await screen.findByText('Um número válido é necessário.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByTestId('evento-confirmar-vincular_orcamento'))
    expect(await screen.findByText('Este evento não envolve custo: não tem orçamento.')).toBeOnTheScreen()

    expect(contar(falsa, COTACOES)).toBe(1)
    expect(corpos(falsa).map((c) => (c as { cotacao_id: string }).cotacao_id)).toEqual([
      COTACAO_ACEITA,
      COTACAO_ACEITA,
    ])
  })

  it('a cotação por arquivo e o cache: apagada ao remover e ao fechar; token e no-store', async () => {
    documentPickerEstado.resultado = {
      canceled: false,
      assets: [{ uri: 'file:///tmp/orc.pdf', name: 'orc.pdf', mimeType: 'application/pdf' }],
    }
    const falsa = await abrirOrcamento()

    await fireEvent.press(screen.getByRole('button', { name: 'Escolher arquivo' }))
    expect(await screen.findByText('Cotação escolhida: orc.pdf')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Remover' }))
    expect(enviosNoCache()).toEqual([])
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    await screen.findByText('Cotação escolhida: orcamento.jpg')
    await fireEvent.press(screen.getByTestId('evento-fechar-vincular_orcamento'))
    await fireEvent.press(await screen.findByTestId('descarte-confirmar'))
    await waitFor(() => expect(enviosNoCache()).toEqual([]))

    const pedidos = falsa.fetch.mock.calls
      .map(([pedido]) => pedido)
      .filter((pedido) => new URL(pedido.url).pathname.includes('referencias-gastos'))
    expect(pedidos.length).toBeGreaterThan(0)
    for (const pedido of pedidos) {
      expect(pedido.headers.get('Authorization')).toBe('Bearer cma_guardado')
      expect(pedido.headers.get('Cache-Control')).toBe('no-store')
    }
  })

  it('a foto recuperada depois de o Android fechar o app abre o orçamento com ela como cotação', async () => {
    imagePickerEstado.resultadoPendente = { canceled: false, assets: [FOTO] }
    await abrirApp(
      apiDeEventos(['ver_eventos'], {
        ...rotasDoDetalheDoEvento(COM_CUSTO),
        [REFERENCIAS]: () => json(200, referenciasDoGasto()),
      }),
    )
    await screen.findByText(/^Olá/)
    await act(async () => router.push(`/evento/${ID_DO_EVENTO}`))

    expect(await screen.findByText('Cotação escolhida: orcamento.jpg')).toBeOnTheScreen()
    const formulario = screen.getByTestId('evento-orcamento-formulario')
    expect(within(formulario).getByLabelText('Descrição do orçamento')).toBeOnTheScreen()
  })
})
