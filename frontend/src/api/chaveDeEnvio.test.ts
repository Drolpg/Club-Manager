import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mensagemDoErro } from '../mensagens'
import { criarGuardador, type GuardadorDeChave } from './chaveDeEnvio'
import { ApiError, apiPost, apiPostComChave, apiPostFormComChave } from './client'

// ADR-030: quem não sabe se o envio gravou repete a chave, e a API devolve o registro que já existe.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const CORPO = { valor: '150.00', itens: [{ descricao: 'Bolas' }] }

type Resultado = [number, unknown] | 'queda' | 'html' | 'cortada'
let chaves: (string | undefined)[]
let resultados: Resultado[]

beforeEach(() => {
  chaves = []
  resultados = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init: RequestInit) => {
      chaves.push((init.headers as Record<string, string>)['Idempotency-Key'])
      const resultado = resultados.shift() ?? [201, { id: 'criado' }]
      if (resultado === 'queda') throw new TypeError('Failed to fetch')
      if (resultado === 'html') return new Response('<html>erro</html>', { status: 404 })
      if (resultado === 'cortada') return new Response('{"id": "cri', { status: 201 })
      return new Response(JSON.stringify(resultado[1]), { status: resultado[0] })
    }),
  )
})

afterEach(() => vi.unstubAllGlobals())

const recusa = (status: number, code: string): Resultado => [
  status,
  { error: { code, message: 'mensagem da API', details: null } },
]
const falha = (envio: Promise<unknown>) => envio.then(() => null, (erro: unknown) => erro)

describe('a chave do envio', () => {
  let guardador: GuardadorDeChave
  beforeEach(() => {
    guardador = criarGuardador()
  })
  const enviar = (corpo: unknown = CORPO, caminho = '/financeiro/entradas/') =>
    apiPostComChave<{ id: string }>(guardador, caminho, corpo)

  it('vai no cabeçalho como um UUID, e a resposta volta como nos outros envios', async () => {
    await expect(enviar()).resolves.toEqual({ id: 'criado' })

    expect(chaves).toEqual([expect.stringMatching(UUID)])
  })

  it('não depende de `randomUUID`, que o navegador só tem em HTTPS ou no localhost', async () => {
    vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) })

    await enviar()

    expect(chaves).toEqual([expect.stringMatching(UUID)])
  })

  it.each<[string, Resultado]>([
    ['a conexão cai', 'queda'],
    ['a API dá 500', recusa(500, 'INTERNAL_ERROR')],
    ['a resposta não tem o envelope da API', 'html'],
    ['a conexão cai no meio da resposta de sucesso', 'cortada'],
  ])('se repete quando %s e o conteúdo é igual', async (_caso, resultado) => {
    resultados = [resultado, resultado]

    await falha(enviar())
    await falha(enviar())
    await enviar(structuredClone(CORPO))

    expect(chaves[0]).toMatch(UUID)
    expect(chaves).toEqual([chaves[0], chaves[0], chaves[0]])
  })

  it('muda depois de um sucesso: o mesmo conteúdo é outro registro', async () => {
    await enviar()
    await enviar()

    expect(chaves[1]).not.toBe(chaves[0])
  })

  // A API responde estas antes de olhar a chave: elas não dizem se o primeiro envio foi gravado.
  const ANTES_DA_CHAVE: [number, string][] = [
    [401, 'NOT_AUTHENTICATED'],
    [403, 'PERMISSION_DENIED'],
    [403, 'CSRF_FAILED'],
    [429, 'MUITAS_TENTATIVAS'],
  ]

  it.each(ANTES_DA_CHAVE)('se repete quando a queda é seguida de %i %s', async (status, code) => {
    resultados = ['queda', recusa(status, code)]

    await falha(enviar())
    expect(await falha(enviar())).toMatchObject({ status, code })
    await enviar()

    expect(chaves[0]).toMatch(UUID)
    expect(chaves).toEqual([chaves[0], chaves[0], chaves[0]])
  })

  it.each(ANTES_DA_CHAVE)('se repete depois de %i %s, mesmo sem queda antes', async (status, code) => {
    resultados = [recusa(status, code)]

    await falha(enviar())
    await enviar()

    expect(chaves[1]).toBe(chaves[0])
  })

  it.each([
    [400, 'VALIDATION_ERROR'],
    [409, 'CONFLITO'],
    [422, 'VALOR_INVALIDO'],
  ])('volta a ser a do primeiro conteúdo depois de outro levar %i %s', async (status, code) => {
    const outro = { ...CORPO, valor: '0' }
    resultados = ['queda', recusa(status, code), 'queda']

    await falha(enviar())
    await falha(enviar(outro))
    await falha(enviar())
    await enviar(outro)

    expect(chaves[2]).toBe(chaves[0])
    // A do conteúdo recusado foi solta: ela não volta.
    expect(new Set(chaves).size).toBe(3)
  })

  it('depois de um sucesso é nova para qualquer conteúdo, até o que ficou sem resposta', async () => {
    const outro = { ...CORPO, valor: '151.00' }
    resultados = ['queda']

    await falha(enviar())
    await enviar(outro)
    await enviar()
    await enviar(outro)

    expect(new Set(chaves).size).toBe(4)
  })

  it.each([
    [400, 'VALIDATION_ERROR'],
    [409, 'CHAVE_DE_IDEMPOTENCIA_REUTILIZADA'],
    [409, 'ENVIO_JA_REGISTRADO'],
    [422, 'VALOR_INVALIDO'],
  ])('muda depois da recusa %i %s, que sobe como veio', async (status, code) => {
    resultados = [recusa(status, code)]

    expect(await falha(enviar())).toMatchObject({ status, code })
    await enviar()

    expect(chaves[1]).not.toBe(chaves[0])
  })

  it.each<[string, unknown, string]>([
    ['um campo', { ...CORPO, valor: '151.00' }, '/financeiro/entradas/'],
    ['a rota', CORPO, '/financeiro/gastos/'],
  ])('muda quando %s é outro depois da queda', async (_caso, corpo, caminho) => {
    resultados = ['queda']

    await falha(enviar())
    await enviar(corpo, caminho)

    expect(chaves[1]).not.toBe(chaves[0])
  })

  it('é a mesma num segundo envio igual que sai antes de o primeiro terminar', async () => {
    await Promise.all([enviar(), enviar()])

    expect(chaves[0]).toMatch(UUID)
    expect(chaves).toEqual([chaves[0], chaves[0]])
  })

  it('a recusa de um envio antigo não solta a chave do seguinte', async () => {
    let recusarAntigo = (_erro: ApiError) => {}
    const antigo = guardador.enviar(['antigo'], () => new Promise((_ok, nao) => (recusarAntigo = nao)))
    resultados = ['queda']
    await falha(enviar())
    recusarAntigo(new ApiError(400, 'VALIDATION_ERROR', 'mensagem da API'))
    await falha(antigo)

    await enviar()

    expect(chaves[1]).toBe(chaves[0])
  })

  it('não aparece no endereço, no console nem no que o navegador guarda', async () => {
    const espioes = (['log', 'info', 'warn', 'error', 'debug'] as const).map((metodo) =>
      vi.spyOn(console, metodo).mockImplementation(() => undefined),
    )
    resultados = ['queda']

    await falha(enviar())
    await enviar()

    const [chave] = chaves
    expect(chave).toMatch(UUID)
    const enderecos = vi.mocked(fetch).mock.calls.map(([url]) => String(url)).join()
    const guardado = JSON.stringify([
      { ...localStorage },
      { ...sessionStorage },
      document.cookie,
      location.href,
    ])
    const escrito = JSON.stringify(espioes.flatMap((espiao) => espiao.mock.calls))
    for (const lugar of [enderecos, guardado, escrito]) expect(lugar).not.toContain(chave)
    vi.restoreAllMocks()
  })

  it('cada formulário tem a sua', async () => {
    resultados = ['queda']

    await falha(enviar())
    await apiPostComChave(criarGuardador(), '/financeiro/entradas/', CORPO)

    expect(chaves[1]).not.toBe(chaves[0])
  })
})

describe('a chave do envio com arquivo', () => {
  const formulario = (arquivo: File, origem = 'Rifa') => {
    const dados = new FormData()
    dados.set('origem', origem)
    dados.set('comprovante', arquivo)
    return dados
  }
  const foto = () => new File(['bytes'], 'nota.png', { type: 'image/png', lastModified: 1 })

  async function doisEnvios(primeiro: FormData, segundo: FormData) {
    const guardador = criarGuardador()
    resultados = ['queda']
    await falha(apiPostFormComChave(guardador, '/financeiro/entradas/', primeiro))
    await apiPostFormComChave(guardador, '/financeiro/entradas/', segundo)
  }

  it('se repete com o mesmo arquivo escolhido', async () => {
    const escolhido = foto()

    await doisEnvios(formulario(escolhido), formulario(escolhido))

    expect(chaves[0]).toMatch(UUID)
    expect(chaves[1]).toBe(chaves[0])
  })

  it('muda quando o arquivo é escolhido de novo', async () => {
    await doisEnvios(formulario(foto()), formulario(foto()))

    expect(chaves[1]).not.toBe(chaves[0])
  })

  it('muda quando um campo é outro', async () => {
    const escolhido = foto()

    await doisEnvios(formulario(escolhido), formulario(escolhido, 'Bingo'))

    expect(chaves[1]).not.toBe(chaves[0])
  })
})

describe('a queda', () => {
  it('num envio com chave, diz que tentar de novo não o repete', async () => {
    resultados = ['queda']

    const erro = await falha(apiPostComChave(criarGuardador(), '/financeiro/entradas/', CORPO))

    expect(erro).toMatchObject({ status: 0, code: 'ENVIO_SEM_RESPOSTA' })
    expect(mensagemDoErro(erro)).toBe(
      'O servidor não respondeu. Pode tentar de novo: se o envio já tiver sido gravado, ele não se repete.',
    )
  })

  it('no meio da resposta de sucesso também é queda: a tela não recebe um registro vazio', async () => {
    resultados = ['cortada', 'cortada']

    const erro = await falha(apiPostComChave(criarGuardador(), '/financeiro/entradas/', CORPO))

    expect(erro).toMatchObject({ status: 0, code: 'ENVIO_SEM_RESPOSTA' })
    // Nas outras escritas, a leitura continua como era.
    await expect(apiPost('/financeiro/categorias/', CORPO)).resolves.toBeNull()
  })

  it('nas outras escritas, continua com o texto de antes e sem chave', async () => {
    resultados = ['queda']

    const erro = await falha(apiPost('/financeiro/categorias/', CORPO))

    expect(chaves).toEqual([undefined])
    expect(mensagemDoErro(erro)).toBe('Não foi possível falar com o servidor. Confira a sua conexão.')
  })
})
