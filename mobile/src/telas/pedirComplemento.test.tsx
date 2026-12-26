import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { arquivosEnvioEstado, imagePickerEstado, limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import { apiFinanceiroFalsa, PESSOA_CARLA, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import {
  COTACAO_ACEITA,
  COTACOES,
  REFERENCIAS,
  referenciasDoGasto,
  rotasDoFormulario,
} from '@/test/formularioDoGastoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { detalheDaSaidaFalso, rotasDoDetalheDaSaida, SAIDA_ID } from '@/test/saidasELancamentosFalso'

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

const COMPLEMENTOS = `POST /api/v1/financeiro/saidas/${SAIDA_ID}/complementos/`
const DETALHE = `GET /api/v1/financeiro/saidas/${SAIDA_ID}/`
const ACOES = 'GET /api/v1/financeiro/acoes/'
const FOTO = { uri: 'file:///tmp/orcamento.jpg', width: 1200, height: 900, fileName: 'orcamento.jpg' }
const CRIADO = {
  id: '0190d000-0000-7000-8000-000000000042',
  saida_id: SAIDA_ID,
  solicitacao_id: '0190d000-0000-7000-8000-0000000000a3',
  valor: '40.00',
  situacao: 'EM_ANDAMENTO',
}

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

function contar(falsa: ReturnType<typeof apiFinanceiroFalsa>, rota: string): number {
  return falsa.pedidos.filter((p) => p.rota === rota).length
}

function enviosNoCache(): string[] {
  return [...arquivosEnvioEstado.gravados.keys()].filter((k) => k.startsWith('file:///cache/envios/'))
}

async function abrirComplemento(acoes: string[], extras: Record<string, Responder> = {}) {
  const falsa = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      ...rotasDoDetalheDaSaida(detalheDaSaidaFalso({ situacao: 'EM_CONFERENCIA', acoes })),
      ...rotasDoFormulario({ [COMPLEMENTOS]: () => json(201, CRIADO), ...extras }),
    }),
  )
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(`/saida/${SAIDA_ID}`))
  await fireEvent.press(await screen.findByRole('button', { name: 'Pedir complemento' }))
  await screen.findByLabelText('Descrição do item 1')
  return falsa
}

async function preencherItem() {
  await fireEvent.changeText(screen.getByLabelText('Descrição do item 1'), 'Pedágio extra')
  await fireEvent.changeText(screen.getByLabelText('Valor do item 1 (R$)'), '40,00')
}

describe('pedir complemento da saída (RF-079, RF-165)', () => {
  it('o botão vem na posição de acoes e abre o formulário sem categoria e setor', async () => {
    await abrirComplemento(['devolver_sobra', 'pedir_complemento', 'liquidar'])

    expect(screen.getByLabelText('Descrição do complemento (opcional)')).toBeOnTheScreen()
    expect(screen.queryByText('Categoria de saída')).toBeNull()
    // O detalhe da saída tem a linha "Setor"; o formulário não tem as escolhas de setor.
    expect(screen.queryAllByTestId(/^saida-complemento-setor-/)).toHaveLength(0)
    expect(screen.getByText('Cotação (opcional)')).toBeOnTheScreen()
    expect(screen.queryByText('Para pedir o complemento, use o site.')).toBeNull()
  })

  it('envia itens, descrição vazia e cotação nula; mostra o texto e consulta tudo de novo', async () => {
    const falsa = await abrirComplemento(['pedir_complemento'])
    const [detalhes, acoes] = [contar(falsa, DETALHE), contar(falsa, ACOES)]
    await preencherItem()

    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('Complemento solicitado.')).toBeOnTheScreen()
    expect(falsa.pedidos.find((p) => p.rota === COMPLEMENTOS)?.corpo).toEqual({
      itens: [{ descricao: 'Pedágio extra', valor: '40.00' }],
      descricao: '',
      cotacao_id: null,
    })
    expect(screen.queryByLabelText('Descrição do item 1')).toBeNull()
    await waitFor(() => expect(contar(falsa, DETALHE)).toBeGreaterThan(detalhes))
    expect(contar(falsa, ACOES)).toBeGreaterThanOrEqual(acoes)
  })

  it('com a cotação pela câmera e o aprovador exigido, manda os dois e apaga a cópia', async () => {
    const falsa = await abrirComplemento(['pedir_complemento'], {
      [REFERENCIAS]: () =>
        json(
          200,
          referenciasDoGasto({ precisa_indicar_aprovador: true, aprovadores_elegiveis: [PESSOA_CARLA] }),
        ),
    })
    await preencherItem()
    await fireEvent.changeText(screen.getByLabelText('Descrição do complemento (opcional)'), 'Pedágios')
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    expect(await screen.findByText('Cotação escolhida: orcamento.jpg')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('radio', { name: PESSOA_CARLA.nome }))

    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    await screen.findByText('Complemento solicitado.')
    expect(falsa.pedidos.find((p) => p.rota === COMPLEMENTOS)?.corpo).toEqual({
      itens: [{ descricao: 'Pedágio extra', valor: '40.00' }],
      descricao: 'Pedágios',
      cotacao_id: COTACAO_ACEITA,
      aprovador_indicado_id: PESSOA_CARLA.id,
    })
    expect(enviosNoCache()).toEqual([])
  })

  it.each([
    ['COMPLEMENTO_JA_EM_ANDAMENTO', 'Já existe um complemento em andamento, ou aprovado à espera de envio, nesta saída.'],
    ['NAO_HA_EXCESSO_PARA_COMPLEMENTO', 'Só é possível pedir complemento quando o gasto supera o enviado.'],
  ])('um 422 %s mostra o texto do site e consulta o detalhe de novo', async (codigo, texto) => {
    const falsa = await abrirComplemento(['pedir_complemento'], {
      [COMPLEMENTOS]: erroDaApi(422, codigo, 'Mensagem interna da API.'),
    })
    const detalhes = contar(falsa, DETALHE)
    await preencherItem()

    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText(texto)).toBeOnTheScreen()
    await waitFor(() => expect(contar(falsa, DETALHE)).toBeGreaterThan(detalhes))
  })

  it('um 403 mostra o texto e reconsulta as ações gerais', async () => {
    const falsa = await abrirComplemento(['pedir_complemento'], {
      [COMPLEMENTOS]: erroDaApi(403, 'PERMISSION_DENIED'),
    })
    const acoes = contar(falsa, ACOES)
    await preencherItem()

    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(contar(falsa, ACOES)).toBeGreaterThan(acoes))
  })

  it('numa nova tentativa com o mesmo arquivo, reaproveita a cotação aceita', async () => {
    let tentativas = 0
    const falsa = await abrirComplemento(['pedir_complemento'], {
      [COMPLEMENTOS]: () => {
        tentativas += 1
        return tentativas === 1
          ? erroDaApi(422, 'APROVADOR_NAO_INDICADO', 'Indique quem decide.')()
          : json(201, CRIADO)
      },
    })
    await preencherItem()
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
    await screen.findByText('Cotação escolhida: orcamento.jpg')

    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))
    await screen.findByText('Indique quem decide.')
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    await screen.findByText('Complemento solicitado.')
    expect(contar(falsa, COTACOES)).toBe(1)
  })

  it('a foto recuperada abre o complemento quando ele é a primeira ação com arquivo', async () => {
    imagePickerEstado.resultadoPendente = { canceled: false, assets: [FOTO] }
    const falsa = apiFinanceiroFalsa(
      rotasBaseFinanceiro({
        ...rotasDoDetalheDaSaida(detalheDaSaidaFalso({ acoes: ['liquidar', 'pedir_complemento'] })),
        ...rotasDoFormulario(),
      }),
    )
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    await act(async () => router.push(`/saida/${SAIDA_ID}`))

    expect(await screen.findByText('Cotação escolhida: orcamento.jpg')).toBeOnTheScreen()
    expect(screen.getByLabelText('Descrição do complemento (opcional)')).toBeOnTheScreen()
  })
})
