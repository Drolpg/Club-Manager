import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import user from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CANAL_DA_SESSAO, recarregarNoInicio, type AvisoDeSessao } from './entreAbas'
import { ADMIN, DIRETOR, erro, simularApi, type Chamada } from './test/api'
import { COMO_ADMIN, REFERENCIAS_DE_GASTOS } from './test/dados'
import { abrirComEndereco } from './test/navegar'
import { segurar } from './test/segurar'

// RF-011: a sessão é do navegador, e não da aba. Sair ou trocar de conta em outra aba muda esta também.

vi.mock('./entreAbas', async (original) => ({
  ...(await original<typeof import('./entreAbas')>()),
  recarregarNoInicio: vi.fn(),
}))

const userEvent = user.setup({ delay: null })
const SESSAO = 'GET /acesso/sessao/'
const GASTO = 'POST /financeiro/gastos/'
const OUTRA = { ...DIRETOR, tem_cargo: true }
const TEXTO = 'Van para o jogo'

const cair = () => {
  throw new TypeError('Failed to fetch')
}

const recarregou = vi.mocked(recarregarNoInicio)
const daSessao = (chamadas: Chamada[]) =>
  chamadas.filter((c) => c.metodo === 'GET' && c.caminho === '/acesso/sessao/').length
const gastos = (chamadas: Chamada[]) => chamadas.filter((c) => c.caminho === '/financeiro/gastos/')
const respirar = () => act(async () => new Promise((pronto) => setTimeout(pronto, 50)))
const voltarAAba = () => act(async () => void fireEvent(window, new Event('focus')))
const fecharPergunta = () => !fireEvent(window, new Event('beforeunload', { cancelable: true }))

/** A outra aba: troca o cookie, como a API faz a cada entrada, e avisa. */
function trocarCookie(valor: string) {
  document.cookie = `csrftoken=${valor}; path=/`
}

let outraAba: BroadcastChannel
const ouvidos: unknown[] = []

async function avisar(aviso: AvisoDeSessao) {
  await act(async () => {
    outraAba.postMessage(aviso)
    await new Promise((pronto) => setTimeout(pronto, 50))
  })
}

/** A pessoa com um pedido de gasto digitado. `estado.sessao` é o que a API responde a "quem está logado". */
async function comTextoDigitado(extras: Record<string, unknown> = {}) {
  const estado: { sessao: unknown } = { sessao: { usuario: ADMIN } }
  const responder = () => (typeof estado.sessao === 'function' ? estado.sessao() : estado.sessao)
  const chamadas = simularApi({
    ...COMO_ADMIN,
    'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS,
    [GASTO]: [201, { id: 's-9' }],
    ...extras,
    [SESSAO]: responder,
  })
  const endereco = abrirComEndereco('/gastos/novo')
  await screen.findByRole('option', { name: 'Transporte' })
  await userEvent.type(screen.getByLabelText('Descrição geral'), TEXTO)
  return { chamadas, estado, endereco }
}

const enviar = () => userEvent.click(screen.getByRole('button', { name: 'Enviar solicitação' }))

function esperarNadaDaPessoaAnterior() {
  expect(recarregou).toHaveBeenCalledTimes(1)
  expect(screen.queryByDisplayValue(TEXTO)).not.toBeInTheDocument()
  expect(screen.queryByText(/Ana Admin/)).not.toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(fecharPergunta()).toBe(false)
}

beforeEach(() => {
  recarregou.mockClear()
  ouvidos.length = 0
  outraAba = new BroadcastChannel(CANAL_DA_SESSAO)
  outraAba.onmessage = ({ data }) => ouvidos.push(data)
})

afterEach(() => {
  outraAba.close()
  vi.unstubAllGlobals()
})

describe('o aviso de outra aba', () => {
  it('se outra pessoa entrou, esquece o digitado sem perguntar e recomeça', async () => {
    const { estado } = await comTextoDigitado()
    estado.sessao = { usuario: OUTRA }
    await avisar('entrou')
    await waitFor(esperarNadaDaPessoaAnterior)
    // Recomeçar não avisa ninguém: duas abas não ficam recarregando uma à outra.
    expect(ouvidos).toEqual([])
  })

  it('se saíram, recomeça sem esperar a rede', async () => {
    const { estado } = await comTextoDigitado()
    estado.sessao = cair
    await avisar('saiu')
    esperarNadaDaPessoaAnterior()
  })

  it('se foi a mesma pessoa, nada se perde, e o envio segue com o cookie novo', async () => {
    const { chamadas, endereco } = await comTextoDigitado()
    trocarCookie('da-nova-entrada')
    await avisar('entrou')
    expect(recarregou).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Descrição geral')).toHaveValue(TEXTO)
    await enviar()
    await waitFor(() => expect(endereco()).toBe('/solicitacoes/s-9'))
    expect(gastos(chamadas)[0].cabecalhos['X-CSRFToken']).toBe('da-nova-entrada')
  })

  it('na sessão vencida, a entrada da mesma pessoa em outra aba libera esta com o texto', async () => {
    const { estado } = await comTextoDigitado({ [GASTO]: erro(401, 'NOT_AUTHENTICATED') })
    estado.sessao = { usuario: null }
    await enviar()
    await userEvent.click(await screen.findByRole('button', { name: 'Entrar de novo' }))
    estado.sessao = { usuario: ADMIN }
    await avisar('entrou')
    await waitFor(() => expect(screen.queryByText('A sua sessão acabou.')).not.toBeInTheDocument())
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Descrição geral')).toHaveValue(TEXTO)
    expect(recarregou).not.toHaveBeenCalled()
  })

  it('na tela de entrar, a entrada em outra aba leva ao Início', async () => {
    const estado = { usuario: null as unknown }
    simularApi({ ...COMO_ADMIN, [SESSAO]: () => ({ usuario: estado.usuario }) })
    abrirComEndereco('/entrar')
    await screen.findByRole('heading', { name: 'Entrar' })
    await avisar('saiu')
    expect(recarregou).not.toHaveBeenCalled()
    estado.usuario = ADMIN
    await avisar('entrou')
    await waitFor(() => expect(recarregou).toHaveBeenCalledTimes(1))
  })

  it('quem entra e quem sai nesta aba avisa as outras', async () => {
    simularApi({
      ...COMO_ADMIN,
      [SESSAO]: { usuario: null },
      'POST /acesso/sessao/': { usuario: ADMIN },
      'DELETE /acesso/sessao/': [204, null],
    })
    abrirComEndereco('/entrar')
    await userEvent.type(await screen.findByLabelText('Nome de usuário ou e-mail'), 'ana')
    await userEvent.type(screen.getByLabelText('Senha'), 'uma-senha-comprida')
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    await waitFor(() => expect(ouvidos).toEqual(['entrou']))
    await userEvent.click(await screen.findByRole('button', { name: 'Sair' }))
    await waitFor(() => expect(ouvidos).toEqual(['entrou', 'saiu']))
    expect(recarregou).not.toHaveBeenCalled()
  })
})

describe('voltar à aba, sem o aviso', () => {
  beforeEach(() => vi.stubGlobal('BroadcastChannel', undefined))

  it.each([
    ['outra pessoa', { usuario: OUTRA }],
    ['ninguém', { usuario: null }],
    ['ninguém, dito pelo 401', erro(401, 'NOT_AUTHENTICATED')],
  ])('com %s na sessão, recomeça', async (_quem, sessao) => {
    const { estado } = await comTextoDigitado()
    estado.sessao = sessao
    await voltarAAba()
    await waitFor(esperarNadaDaPessoaAnterior)
  })

  it.each([
    ['sem rede', cair],
    ['com 503', () => [503, 'fora do ar']],
    ['com a mesma pessoa', { usuario: ADMIN }],
  ])('%s, nada muda', async (_quando, sessao) => {
    const { chamadas, estado, endereco } = await comTextoDigitado()
    const antes = daSessao(chamadas)
    estado.sessao = sessao
    await voltarAAba()
    await waitFor(() => expect(daSessao(chamadas)).toBe(antes + 1))
    await respirar()
    expect(recarregou).not.toHaveBeenCalled()
    expect(endereco()).toBe('/gastos/novo')
    expect(screen.getByLabelText('Descrição geral')).toHaveValue(TEXTO)
    expect(screen.queryByRole('heading', { name: 'Entrar' })).not.toBeInTheDocument()
    expect(fecharPergunta()).toBe(true)
  })

  it('a sessão que já se sabia vencida segue à espera de "Entrar de novo"', async () => {
    const { chamadas, estado } = await comTextoDigitado({ [GASTO]: erro(401, 'NOT_AUTHENTICATED') })
    estado.sessao = { usuario: null }
    await enviar()
    await screen.findByText('A sua sessão acabou.')
    const antes = daSessao(chamadas)
    await voltarAAba()
    await waitFor(() => expect(daSessao(chamadas)).toBe(antes + 1))
    await respirar()
    expect(recarregou).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Descrição geral')).toHaveValue(TEXTO)
  })

  it('alternar janelas sem parar não dispara uma consulta por vez', async () => {
    const { chamadas } = await comTextoDigitado()
    const antes = daSessao(chamadas)
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      for (let volta = 0; volta < 40; volta += 1) {
        fireEvent(window, new Event('focus'))
        fireEvent(document, new Event('visibilitychange'))
        await act(async () => void (await vi.advanceTimersByTimeAsync(300)))
      }
      // 12 segundos alternando: a primeira volta e uma a cada 5 segundos.
      expect(daSessao(chamadas) - antes).toBe(3)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('o envio que partiria antes da conferência', () => {
  beforeEach(() => vi.stubGlobal('BroadcastChannel', undefined))

  it('com outra pessoa na sessão, não sai do navegador', async () => {
    const { chamadas, estado } = await comTextoDigitado()
    trocarCookie('de-outra-pessoa')
    estado.sessao = { usuario: OUTRA }
    await enviar()
    await waitFor(esperarNadaDaPessoaAnterior)
    expect(gastos(chamadas)).toEqual([])
  })

  it('sem resposta à conferência, fica retido com o texto, e sai quando ela diz que é a mesma', async () => {
    const { chamadas, estado, endereco } = await comTextoDigitado()
    trocarCookie('da-nova-entrada')
    estado.sessao = cair
    await enviar()
    expect(await screen.findByText(/O servidor não respondeu/)).toBeInTheDocument()
    expect(gastos(chamadas)).toEqual([])
    expect(screen.getByLabelText('Descrição geral')).toHaveValue(TEXTO)
    estado.sessao = { usuario: ADMIN }
    await enviar()
    await waitFor(() => expect(endereco()).toBe('/solicitacoes/s-9'))
    expect(gastos(chamadas)).toHaveLength(1)
  })

  it('o que já partiu leva o cookie da pessoa da tela, e a recusa da API muda a tela', async () => {
    const { chamadas, estado } = await comTextoDigitado({ [GASTO]: erro(403, 'CSRF_FAILED') })
    const envio = segurar(GASTO)
    await enviar()
    trocarCookie('de-outra-pessoa')
    estado.sessao = { usuario: OUTRA }
    await act(async () => envio.soltar())
    await waitFor(esperarNadaDaPessoaAnterior)
    expect(gastos(chamadas)[0].cabecalhos['X-CSRFToken']).toBe('de-teste')
  })

  it('a resposta pedida antes da troca não vale: a pergunta é repetida', async () => {
    const { chamadas, estado } = await comTextoDigitado()
    const antes = daSessao(chamadas)
    const consulta = segurar(SESSAO, 1)
    await voltarAAba()
    await waitFor(() => expect(daSessao(chamadas)).toBe(antes + 1))
    trocarCookie('de-outra-pessoa')
    estado.sessao = { usuario: OUTRA }
    await act(async () => consulta.soltar())
    await waitFor(esperarNadaDaPessoaAnterior)
    expect(daSessao(chamadas)).toBe(antes + 2)
  })

  it('sair com outra pessoa na sessão não a tira', async () => {
    const { chamadas, estado } = await comTextoDigitado({ 'DELETE /acesso/sessao/': [204, null] })
    trocarCookie('de-outra-pessoa')
    estado.sessao = { usuario: OUTRA }
    await userEvent.click(screen.getByRole('button', { name: 'Sair' }))
    await waitFor(() => expect(recarregou).toHaveBeenCalledTimes(1))
    expect(chamadas.filter((c) => c.metodo === 'DELETE')).toEqual([])
  })
})
