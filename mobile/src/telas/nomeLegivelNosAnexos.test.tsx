import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { router } from 'expo-router'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import {
  abrirDetalhe as abrirSolicitacao,
  apiDoDetalhe as apiDaSolicitacao,
  CONTEUDO_DO_GASTO,
  versao,
} from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import {
  apiDeDocumentos,
  DETALHE_DO_DOCUMENTO,
  detalheDoDocumento,
  documentoDaLista,
  ID_DO_DOCUMENTO,
  LISTA_DE_DOCUMENTOS,
  paginaDeDocumentos,
  versaoDoDocumento,
} from '@/test/documentosFalsos'
import { entradaFalsa, rotasDoDetalheDaEntrada } from '@/test/entradasERecorrenciasFalso'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  detalheDaSaidaFalso,
  envioFalso,
  prestacaoFalsa,
  rotasDoDetalheDaSaida,
  SAIDA_ID,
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

const UUID_JPG = 'eeaf278b-4c2a-4d1b-8a09-1234567890ab.jpg'
const HASH_PDF = 'a1b2c3d4e5f60718293a4b5c6d7e8f90.pdf'
const ENTRADA_ID = '0190f000-0000-7000-8000-000000000801'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

describe('exibição de nomes legíveis nos anexos (RF-071, RF-164, RF-165)', () => {
  it('na entrada, omite nome UUID no botão e mantém nome legível', async () => {
    const falsaUuid = apiFinanceiroFalsa(
      rotasBaseFinanceiro(
        rotasDoDetalheDaEntrada(
          entradaFalsa({ id: ENTRADA_ID, comprovante_disponivel: true, comprovante_nome: UUID_JPG }),
        ),
      ),
    )
    await abrirApp(falsaUuid)
    await screen.findByText(/^Olá/)
    await act(async () => router.push(`/entrada/${ENTRADA_ID}`))

    expect(await screen.findByRole('button', { name: 'Abrir comprovante' })).toBeOnTheScreen()
    expect(screen.queryByText(/eeaf278b/)).toBeNull()
  })

  it(
    'na saída, omite nomes gerados no envio, na prestação e na cotação, mantendo nomes legíveis',
    async () => {
    const falsa = apiFinanceiroFalsa(
      rotasBaseFinanceiro(
        rotasDoDetalheDaSaida(
          detalheDaSaidaFalso({
            envios: [
              envioFalso({ id: '0190d000-0000-7000-8000-0000000000a1', comprovante_nome: UUID_JPG }),
              envioFalso({ id: '0190d000-0000-7000-8000-0000000000a2', comprovante_nome: 'ted.pdf' }),
            ],
            prestacoes: [
              prestacaoFalsa({ id: '0190d000-0000-7000-8000-0000000000b1', comprovante_nome: HASH_PDF }),
              prestacaoFalsa({ id: '0190d000-0000-7000-8000-0000000000b2', comprovante_nome: 'nota.pdf' }),
            ],
            cotacao: { id: '0190d000-0000-7000-8000-000000000071', nome: UUID_JPG, disponivel: true },
          }),
        ),
      ),
    )
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    await act(async () => router.push(`/saida/${SAIDA_ID}`))

    expect(await screen.findByRole('button', { name: 'Abrir cotação' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Abrir comprovante do envio' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Abrir comprovante do envio (ted.pdf)' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Abrir comprovante da prestação' })).toBeOnTheScreen()
    expect(
      screen.getByRole('button', { name: 'Abrir comprovante da prestação (nota.pdf)' }),
    ).toBeOnTheScreen()
    expect(screen.queryByText(/eeaf278b|a1b2c3d4/)).toBeNull()
  })

  it('na solicitação, omite nome UUID da cotação no botão', async () => {
    const gasto = versao({
      conteudo: { ...CONTEUDO_DO_GASTO, cotacao_nome: UUID_JPG },
      valor: '150.00',
      resumo: 'Bolas de treino',
    })
    await abrirSolicitacao(apiDaSolicitacao({ versoes: [gasto] }))

    expect(await screen.findByRole('button', { name: 'Abrir cotação' })).toBeOnTheScreen()
    expect(screen.queryByText(/eeaf278b/)).toBeNull()
  })

  it('nas versões de documento ou ata, troca UUID por Arquivo anexado e mantém nome legível', async () => {
    const detalhe = detalheDoDocumento({
      versoes: [
        versaoDoDocumento({ numero: 1, nome: 'ata-reuniao.pdf', tamanho: 512000 }),
        versaoDoDocumento({
          numero: 2,
          situacao: 'VIGENTE',
          nome: UUID_JPG,
          tamanho: 870400,
        }),
      ],
    })
    const falsa = apiDeDocumentos(['ver_documentos'], {
      [LISTA_DE_DOCUMENTOS]: paginaDeDocumentos([documentoDaLista()]),
      [DETALHE_DO_DOCUMENTO]: () => json(200, detalhe),
    })
    await abrirApp(falsa)
    await fireEvent.press(await screen.findByRole('button', { name: 'Documentos' }))
    await fireEvent.press(await screen.findByTestId(`documento-${ID_DO_DOCUMENTO}`))

    const tela = within(await screen.findByTestId('detalhe-do-documento'))
    expect(tela.getByText('Arquivo anexado · 850 KB')).toBeOnTheScreen()
    expect(tela.getByText('ata-reuniao.pdf · 500 KB')).toBeOnTheScreen()
    expect(tela.queryByText(/eeaf278b/)).toBeNull()
  })
})
