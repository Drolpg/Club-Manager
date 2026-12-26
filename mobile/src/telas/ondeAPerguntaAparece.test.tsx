// Onde a pergunta de descarte aparece: uma vez só, com mais de um texto na tela, e sempre com o formulário de
// que ela fala à vista.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { type Href, router } from 'expo-router'

import { json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  apiDoFeed,
  DETALHE_DO_COMUNICADO,
  detalheDoComunicado,
  ID_DO_COMUNICADO,
} from '@/test/comunicadosFalsos'
import {
  apiFinanceiroFalsa,
  CATEGORIA_MENSALIDADE,
  CHAVE_PIX_PADRAO,
  detalheDaCobranca,
  PESSOA_BRUNO,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const F = '/api/v1/financeiro'
const COBRANCA = detalheDaCobranca()

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const pergunta = () => screen.queryByText('Descartar o que você preencheu?')
const perguntou = () => waitFor(() => expect(pergunta()).toBeOnTheScreen())
const tocar = (nome: string) => fireEvent.press(screen.getByRole('button', { name: nome }))
const em = (caminho: string) => waitFor(() => expect(screen).toHavePathname(caminho))
const tocarNaAba = (nome: string) => fireEvent.press(screen.getByRole('tab', { name: nome }))
const digitar = async (rotulo: string, texto: string) =>
  fireEvent.changeText(await screen.findByLabelText(rotulo), texto)

describe('dois textos na mesma tela', () => {
  async function abrirComDoisTextos() {
    const falsa = apiDoFeed(['ver_feed'], {
      [DETALHE_DO_COMUNICADO]: () =>
        json(200, detalheDoComunicado({ acoes: ['despublicar', 'fixar', 'comentar'] })),
    })
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    await act(async () => router.push(`/comunicado/${ID_DO_COMUNICADO}` as Href))
    await digitar('Seu comentário', 'Estarei lá')
    await fireEvent.press(screen.getByTestId('comunicado-acao-despublicar'))
    await digitar('Motivo', 'Data errada')
  }

  it('pergunta uma vez, e "Descartar" sai', async () => {
    await abrirComDoisTextos()

    await tocar('Voltar')
    await perguntou()
    await tocar('Descartar')

    await em('/')
    expect(pergunta()).toBeNull()
  })

  it('"Continuar" deixa os dois protegidos', async () => {
    await abrirComDoisTextos()
    await tocar('Voltar')
    await perguntou()
    await tocar('Continuar preenchendo')

    await digitar('Motivo', '')
    await tocar('Voltar')
    await perguntou()
    await tocar('Continuar preenchendo')

    await digitar('Motivo', 'Outra')
    await digitar('Seu comentário', '')
    await tocar('Voltar')
    await perguntou()
  })

  it('fechar a ação não pergunta pelo comentário, que continua na tela', async () => {
    await abrirComDoisTextos()
    await digitar('Motivo', '')

    await tocar('Fechar')

    expect(pergunta()).toBeNull()
    expect(screen.queryByLabelText('Motivo')).toBeNull()
    expect(screen.getByLabelText('Seu comentário')).toHaveDisplayValue('Estarei lá')
  })
})

describe('o formulário preenchido em outra aba', () => {
  async function abrirNoFinanceiro(...destinos: string[]) {
    const rotas: Record<string, Responder> = {
      [`GET ${F}/pessoas/`]: () => json(200, [PESSOA_BRUNO]),
      [`GET ${F}/categorias/`]: () => json(200, [CATEGORIA_MENSALIDADE]),
      [`GET ${F}/chaves-pix/`]: () => json(200, [CHAVE_PIX_PADRAO]),
      [`GET ${F}/cobrancas/${COBRANCA.id}/`]: () => json(200, COBRANCA),
      [`GET ${F}/cobrancas/${COBRANCA.id}/historico/`]: () => json(200, []),
    }
    await abrirApp(apiFinanceiroFalsa(rotasBaseFinanceiro(rotas)))
    await screen.findByText(/^Olá/)
    await act(async () => router.push('/financeiro'))
    await act(async () => router.push('/cobranca/nova'))
    await digitar('Descrição', 'Camisa')
    for (const destino of destinos) await act(async () => router.push(destino as Href))
  }

  it('o atalho do Início mostra o formulário junto da pergunta; continuar fica nele', async () => {
    await abrirNoFinanceiro()
    await tocarNaAba('Início')
    await em('/')

    await fireEvent.press(await screen.findByTestId('atalho-cobrancas'))
    await perguntou()
    await em('/cobranca/nova')
    await tocar('Continuar preenchendo')

    expect(screen).toHavePathname('/cobranca/nova')
    expect(screen.getByLabelText('Descrição')).toHaveDisplayValue('Camisa')
  })

  it('descartar leva ao destino do atalho', async () => {
    await abrirNoFinanceiro()
    await tocarNaAba('Início')
    await fireEvent.press(await screen.findByTestId('atalho-cobrancas'))
    await perguntou()

    await tocar('Descartar')

    await em('/financeiro')
    expect(screen.queryByTestId('nova-cobranca', { includeHiddenElements: true })).toBeNull()
  })

  it('com dois formulários na mesma aba, desistir no segundo deixa os dois protegidos', async () => {
    await abrirNoFinanceiro('/comunicado/novo')
    await digitar('Título', 'Reunião')
    await tocarNaAba('Financeiro')
    await perguntou()
    await tocar('Descartar')
    await perguntou()
    await tocar('Continuar preenchendo')
    expect(screen).toHavePathname('/comunicado/novo')

    await tocar('Voltar')
    await perguntou()
    await tocar('Descartar')
    await em('/cobranca/nova')
    await tocar('Voltar')
    await perguntou()
  })

  it('com outra tela por cima, a pergunta também vem com o formulário à vista', async () => {
    await abrirNoFinanceiro(`/cobranca/${COBRANCA.id}`)
    await em(`/cobranca/${COBRANCA.id}`)

    await tocarNaAba('Financeiro')
    await perguntou()
    await em('/cobranca/nova')
    await tocar('Continuar preenchendo')
    expect(screen.getByLabelText('Descrição')).toHaveDisplayValue('Camisa')

    await tocarNaAba('Financeiro')
    await perguntou()
    await tocar('Descartar')
    await em('/financeiro')
  })
})
