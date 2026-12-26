// O que a API vai exigir é dito antes do envio, junto do campo, à vista e no leitor de tela.
import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { router } from 'expo-router'

import { apiFalsa, erroDaApi, json, semConteudo, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  apiDeEventos,
  detalheDoEvento,
  ID_DO_EVENTO,
  REFERENCIAS_DO_EVENTO,
  referenciasDoEvento,
  rotasDoDetalheDoEvento,
} from '@/test/eventosFalsos'
import { marcaDoClube } from '@/test/marcaFalsa'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const DICA_DA_SENHA = 'Pelo menos 10 caracteres. Não use só números nem uma senha muito comum.'
const DICA_DO_NOME =
  'De 3 a 30 caracteres, sem espaço nem acento. Vale letra, número, ponto, hífen e sublinhado.'
const DICA_DO_CUSTO =
  'Ligue se o evento vai gastar dinheiro do clube. Depois da proposta, quem aprova eventos ainda abre o ' +
  'orçamento, e o evento só entra no calendário com os dois aprovados.'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
})

async function abrirLink(caminho: string, extra: Record<string, Responder> = {}) {
  const api = apiFalsa({
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
    'POST /api/v1/acesso/app/convites/consultar/': semConteudo,
    ...extra,
  })
  await abrirApp(api)
  await fireEvent.press(await screen.findByRole('button', { name: 'Tenho um convite ou um link' }))
  await fireEvent.changeText(await screen.findByLabelText('Link'), `https://clube.exemplo.org${caminho}`)
  await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }))
}

describe('no cadastro', () => {
  it('diz o tamanho da senha e o formato do nome de usuário, também ao leitor de tela', async () => {
    await abrirLink('/convite/abc123')

    expect(await screen.findByText(DICA_DA_SENHA)).toBeOnTheScreen()
    expect(screen.getByText(DICA_DO_NOME)).toBeOnTheScreen()
    expect(screen.getByLabelText('Senha').props.accessibilityHint).toBe(DICA_DA_SENHA)
    expect(screen.getByLabelText('Nome de usuário').props.accessibilityHint).toBe(DICA_DO_NOME)
  })

  it('com o campo recusado, a dica continua ao lado do motivo da API', async () => {
    await abrirLink('/convite/abc123', {
      'POST /api/v1/acesso/app/cadastros/': erroDaApi(400, 'VALIDATION_ERROR', 'x', {
        senha: ['Esta senha é muito comum.'],
      }),
    })
    await fireEvent.press(await screen.findByRole('button', { name: 'Cadastrar' }))

    expect(await screen.findByText('Esta senha é muito comum.')).toBeOnTheScreen()
    expect(screen.getByText(DICA_DA_SENHA)).toBeOnTheScreen()
  })
})

describe('em eventos', () => {
  beforeEach(() => guardado.set('cm.token', 'cma_guardado'))

  it('"Envolve custo" diz que alguém ainda abre o orçamento', async () => {
    await abrirApp(
      apiDeEventos(['ver_eventos', 'propor_evento'], { [REFERENCIAS_DO_EVENTO]: referenciasDoEvento() }),
    )
    await screen.findByText(/^Olá/)
    await act(async () => router.push('/evento/novo'))

    expect(await screen.findByText(DICA_DO_CUSTO)).toBeOnTheScreen()
    expect(screen.getByTestId('evento-campo-custo').props.accessibilityHint).toBe(DICA_DO_CUSTO)
  })

  it('ao confirmar a realização, diz quando a data e o motivo podem ficar vazios', async () => {
    const evento = detalheDoEvento({ acoes: ['confirmar_realizacao'] })
    await abrirApp(apiDeEventos(['ver_eventos'], rotasDoDetalheDoEvento(evento)))
    await screen.findByText(/^Olá/)
    await act(async () => router.push(`/evento/${ID_DO_EVENTO}`))
    await fireEvent.press(await screen.findByTestId('evento-acao-confirmar_realizacao'))

    const tela = within(screen.getByTestId('evento-campo-motivo-realizacao').parent!.parent!)
    expect(screen.getByText('Sem data, vale a de hoje.')).toBeOnTheScreen()
    expect(tela.getByText('Opcional se o evento aconteceu no dia previsto; em outro dia, é obrigatório.'))
      .toBeOnTheScreen()
  })
})
